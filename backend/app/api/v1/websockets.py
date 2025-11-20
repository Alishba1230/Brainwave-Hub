from fastapi import APIRouter, HTTPException
from app.models.user import User
from app.core.security import get_current_user
from app.database.mongodb import get_database
from app.api.v1.sessions import add_vote, add_comment, add_refined_idea
import socketio
import bleach
from bson import ObjectId
from bson.errors import InvalidId
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

# Explicitly set CORS to wildcard
sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins="*",)

router = APIRouter()

def sanitize_input(text: str) -> str:
    return bleach.clean(text, tags=[], strip=True)[:500]

def convert_object_ids(data):
    if isinstance(data, dict):
        return {k: convert_object_ids(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [convert_object_ids(v) for v in data]
    elif isinstance(data, ObjectId):
        return str(data)
    elif isinstance(data, datetime):
        return data.isoformat()
    return data

@sio.event
async def connect(sid, environ, auth):
    logger.info(f"Connect attempt: SID={sid}, auth={auth}")
    token = auth.get('token') if auth else None
    logger.info(f"Extracted token: {token[:50] if token else 'None'}")
    if not token:
        logger.warning(f"No token provided for SID={sid}, disconnecting")
        await sio.disconnect(sid)
        return False
    try:
        user = await get_current_user(token)
        logger.info(f"Authentication successful for user: {user.email}")
        await sio.save_session(sid, {'user': user.dict(), 'session_id': None})
        logger.info(f"Session saved for SID={sid}")
        await sio.emit('connected', {'message': 'Connected successfully', 'sid': sid}, room=sid)
        return True
    except HTTPException as e:
        logger.error(f"Authentication failed for SID={sid}: {e.detail}, status_code={e.status_code}")
        await sio.disconnect(sid)
        return False
    except Exception as e:
        logger.error(f"Unexpected error in connect for SID={sid}: {str(e)}")
        await sio.disconnect(sid)
        return False

@sio.event
async def disconnect(sid):
    session = await sio.get_session(sid)
    user = session.get('user', {})
    logger.info(f"Disconnect: SID={sid}, user={user.get('email', 'unknown')}")
    for room in sio.rooms(sid):
        if room != sid:
            await sio.emit('leave', {'user': user.get('email'), 'message': f"{user.get('full_name', 'User')} left the session"}, room=room)

@sio.event
async def join(sid, data):
    session_id = data.get('session_id')
    logger.info(f"Join attempt: SID={sid}, data={data}")
    if not session_id:
        logger.warning(f"No session_id provided for SID={sid}")
        await sio.disconnect(sid)
        return
    session = await sio.get_session(sid)
    user = session.get('user', {})
    db = get_database()
    try:
        logger.info(f"Checking session {session_id} for SID={sid}")
        session_data = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session_data:
            logger.error(f"Session not found: {session_id}")
            await sio.disconnect(sid)
            return
        if not session_data['is_public'] and user.get('email') not in session_data['participants']:
            logger.error(f"User {user.get('email')} not authorized for private session {session_id}")
            await sio.disconnect(sid)
            return
        # Add user to participants
        if user.get('email') not in session_data['participants']:
            result = db.sessions.update_one(
                {'_id': ObjectId(session_id)},
                {'$addToSet': {'participants': user.get('email')}}
            )
            if result.modified_count > 0:
                logger.info(f"Successfully added {user.get('email')} to participants of session {session_id}")
            else:
                # Verify the update by querying again
                updated_session = db.sessions.find_one({'_id': ObjectId(session_id)})
                if user.get('email') not in updated_session['participants']:
                    logger.error(f"Database update failed for {user.get('email')} in session {session_id}, current participants: {updated_session['participants']}")
                else:
                    logger.info(f"User {user.get('email')} already in participants, no change needed for session {session_id}")
        else:
            logger.info(f"User {user.get('email')} already in participants for session {session_id}")
        await sio.enter_room(sid, session_id)
        session['session_id'] = session_id
        logger.info(f"User {user.get('email')} joined room {session_id}")
        await sio.emit('join_response', {'message': 'Joined successfully', 'session_id': session_id}, room=sid)
        await sio.emit('join', {'user': user.get('email'), 'message': f"{user.get('full_name', 'User')} joined the session"}, room=session_id)
    except InvalidId:
        logger.error(f"Invalid session ID: {session_id}")
        await sio.disconnect(sid)
    except Exception as e:
        logger.error(f"Error in join for SID={sid}: {str(e)}")
        await sio.disconnect(sid)

@sio.event
async def new_idea(sid, data):
    session_id = data.get('session_id')
    session = await sio.get_session(sid)
    user = session.get('user', {})
    db = get_database()
    try:
        logger.info(f"New idea request: SID={sid}, data={data}")
        if session_id not in sio.rooms(sid):
            logger.error(f"User {user.get('email')} not in room for session {session_id}")
            return
        session_data = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session_data:
            logger.error(f"Session not found: {session_id}")
            return
        idea_in = {'idea': sanitize_input(data['idea']), 'idea_description': sanitize_input(data['idea_description'])}
        if not idea_in['idea'] or not idea_in['idea_description']:
            logger.error(f"Invalid idea data: {idea_in}")
            return
        idea = {
            'idea_id': str(ObjectId()),
            'idea': idea_in['idea'],
            'idea_description': idea_in['idea_description'],
            'created_by': user.get('email'),
            'created_at': datetime.utcnow().isoformat(),
            'votes': [],
            'comments': [],
            'refined_from': None,
            'linked_to': None,
            'refinement_description': None
        }
        db.sessions.update_one({'_id': ObjectId(session_id)}, {'$push': {'ideas': idea}})
        updated_session = db.sessions.find_one({'_id': ObjectId(session_id)})
        updated_session['id'] = str(updated_session['_id'])
        await sio.emit('new_idea', convert_object_ids({'id': session_id, 'ideas': updated_session['ideas']}), room=session_id)
        logger.info(f"New idea added to session {session_id} by {user.get('email')}")
    except Exception as e:
        logger.error(f"Error in new_idea: {str(e)}")
        return

@sio.event
async def vote(sid, data):
    session_id = data.get('session_id')
    idea_id = data.get('idea_id')
    vote_type = data.get('vote_type')
    session = await sio.get_session(sid)
    user = session.get('user', {})
    db = get_database()
    try:
        logger.info(f"Vote request: SID={sid}, data={data}")
        if not session_id or not idea_id or not vote_type:
            logger.warning(f"Missing required fields for vote: {data}")
            return
        if vote_type not in ['up', 'down']:
            logger.error(f"Invalid vote_type: {vote_type}")
            return
        if session_id not in sio.rooms(sid):
            logger.error(f"User {user.get('email')} not in room for session {session_id}")
            return
        session_data = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session_data:
            logger.error(f"Session not found: {session_id}")
            return
        updated_session = await add_vote(session_id, idea_id, user.get('email'), vote_type)
        if updated_session:
            updated_session['id'] = str(updated_session['_id'])
            await sio.emit('vote', convert_object_ids({'id': session_id, 'ideas': updated_session['ideas']}), room=session_id)
            logger.info(f"Vote {vote_type} added to idea {idea_id} in session {session_id} by {user.get('email')}")
        else:
            logger.warning(f"Vote not applied for idea {idea_id} in session {session_id} - check idea_id existence")
    except InvalidId as e:
        logger.error(f"Invalid ID error in vote: {str(e)}")
        return
    except HTTPException as e:
        logger.error(f"Vote error: {str(e.detail)}")
        return
    except Exception as e:
        logger.error(f"Unexpected error in vote: {str(e)}")
        return

@sio.event
async def comment(sid, data):
    session_id = data.get('session_id')
    idea_id = data.get('idea_id')
    content = sanitize_input(data.get('content', ''))
    session = await sio.get_session(sid)
    user = session.get('user', {})
    db = get_database()
    try:
        logger.info(f"Comment request: SID={sid}, data={data}")
        if not session_id or not idea_id or not content:
            logger.warning(f"Missing required fields for comment: {data}")
            return
        if session_id not in sio.rooms(sid):
            logger.error(f"User {user.get('email')} not in room for session {session_id}")
            return
        session_data = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session_data:
            logger.error(f"Session not found: {session_id}")
            return
        updated_session = await add_comment(session_id, idea_id, user.get('email'), content)
        if updated_session:
            updated_session['id'] = str(updated_session['_id'])
            await sio.emit('comment', convert_object_ids({'id': session_id, 'ideas': updated_session['ideas']}), room=session_id)
            logger.info(f"Comment added to idea {idea_id} in session {session_id} by {user.get('email')}")
        else:
            logger.warning(f"Comment not applied for idea {idea_id} in session {session_id} - check idea_id existence")
    except InvalidId as e:
        logger.error(f"Invalid ID error in comment: {str(e)}")
        return
    except HTTPException as e:
        logger.error(f"Comment error: {str(e.detail)}")
        return
    except Exception as e:
        logger.error(f"Unexpected error in comment: {str(e)}")
        return

@sio.event
async def refine_idea(sid, data):
    session_id = data.get('session_id')
    idea_in = {'idea': sanitize_input(data['idea']), 'idea_description': sanitize_input(data['idea_description'])}
    refined_from = data.get('refined_from')
    refinement_description = sanitize_input(data.get('refinement_description', ''))
    session = await sio.get_session(sid)
    user = session.get('user', {})
    db = get_database()
    try:
        logger.info(f"Refine request: SID={sid}, data={data}")
        if not session_id or not idea_in['idea'] or not idea_in['idea_description'] or not refined_from:
            logger.warning(f"Missing required fields for refine_idea: {data}")
            return
        if session_id not in sio.rooms(sid):
            logger.error(f"User {user.get('email')} not in room for session {session_id}")
            return
        session_data = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session_data:
            logger.error(f"Session not found: {session_id}")
            return
        updated_session = await add_refined_idea(session_id, idea_in, user.get('email'), refined_from, refinement_description)
        if updated_session:
            updated_session['id'] = str(updated_session['_id'])
            await sio.emit('refine_idea', convert_object_ids({'id': session_id, 'ideas': updated_session['ideas']}), room=session_id)
            logger.info(f"Refined idea added to session {session_id} by {user.get('email')}")
        else:
            logger.warning(f"Refinement not applied for session {session_id} - check refined_from existence")
    except InvalidId as e:
        logger.error(f"Invalid ID error in refine_idea: {str(e)}")
        return
    except HTTPException as e:
        logger.error(f"Refine idea error: {str(e.detail)}")
        return
    except Exception as e:
        logger.error(f"Unexpected error in refine_idea: {str(e)}")
        return

socket_app = socketio.ASGIApp(sio)