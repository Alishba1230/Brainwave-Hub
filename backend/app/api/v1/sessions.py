from datetime import datetime
from fastapi import APIRouter, HTTPException, status, Depends
from typing import List
from app.models.session import Session, SessionCreate, SessionUpdate, Idea, Vote, Comment
from app.models.user import User
from app.database.mongodb import get_database
from app.core.security import get_current_user
from bson import ObjectId
from bson.errors import InvalidId
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

@router.post('/', response_model=Session)
async def create_session(session_in: SessionCreate, current_user: User = Depends(get_current_user)):
    db = get_database()
    session_dict = {
        "title": session_in.title or f"Session by {current_user.email} - {datetime.utcnow().strftime('%Y%m%d-%H%M%S')}",
        "description": session_in.description or "No description provided",
        "is_public": session_in.is_public,
        "created_by": current_user.email,
        "participants": [current_user.email],
        "ideas": []
    }
    result = db.sessions.insert_one(session_dict)
    session_dict['id'] = str(result.inserted_id)
    logger.info(f"Session created: {session_dict['id']} by {current_user.email}")
    return Session(**session_dict)

@router.get('/', response_model=List[Session])
async def list_sessions(current_user: User = Depends(get_current_user)):
    db = get_database()
    sessions = list(db.sessions.find({'$or': [{'is_public': True}, {'participants': current_user.email}]}))
    for session in sessions:
        session['id'] = str(session['_id'])
    return [Session(**session) for session in sessions]

@router.get('/my', response_model=List[Session])
async def get_my_sessions(current_user: User = Depends(get_current_user)):
    db = get_database()
    sessions = list(db.sessions.find({'participants': current_user.email}))
    for session in sessions:
        session['id'] = str(session['_id'])
    return [Session(**session) for session in sessions]

@router.get('/public', response_model=List[Session])
async def get_public_sessions(current_user: User = Depends(get_current_user)):
    db = get_database()
    sessions = list(db.sessions.find({'is_public': True}))
    for session in sessions:
        session['id'] = str(session['_id'])
    return [Session(**session) for session in sessions]

@router.get('/{session_id}', response_model=Session)
async def get_session(session_id: str, current_user: User = Depends(get_current_user)):
    db = get_database()
    try:
        session = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session:
            raise HTTPException(status_code=404, detail='Session not found')
        if not session['is_public'] and current_user.email not in session['participants']:
            raise HTTPException(status_code=403, detail='Not authorized')
        session['id'] = str(session['_id'])
        return Session(**session)
    except InvalidId:
        raise HTTPException(status_code=400, detail='Invalid session ID')

@router.put('/{session_id}', response_model=Session)
async def update_session(session_id: str, session_in: SessionUpdate, current_user: User = Depends(get_current_user)):
    db = get_database()
    try:
        session = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session:
            raise HTTPException(status_code=404, detail='Session not found')
        if session['created_by'] != current_user.email:
            raise HTTPException(status_code=403, detail='Only creator can update')
        update_data = session_in.dict(exclude_unset=True)
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id)},
            {'$set': update_data},
            return_document=True
        )
        session['id'] = str(session['_id'])
        return Session(**session)
    except InvalidId:
        raise HTTPException(status_code=400, detail='Invalid session ID')

@router.post('/{session_id}/join', response_model=Session)
async def join_session(session_id: str, current_user: User = Depends(get_current_user)):
    db = get_database()
    try:
        session = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session:
            raise HTTPException(status_code=404, detail='Session not found')
        if not session['is_public'] and current_user.email not in session['participants']:
            raise HTTPException(status_code=403, detail='Not invited to private session')
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id)},
            {'$addToSet': {'participants': current_user.email}},
            return_document=True
        )
        if not session:
            raise HTTPException(status_code=404, detail='Session not found')
        session['id'] = str(session['_id'])
        return Session(**session)
    except InvalidId:
        raise HTTPException(status_code=400, detail='Invalid session ID')

@router.post('/{session_id}/ideas', response_model=Session)
async def add_idea(session_id: str, idea_in: dict, current_user: User = Depends(get_current_user)):
    db = get_database()
    try:
        session = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session:
            raise HTTPException(status_code=404, detail='Session not found')
        if current_user.email not in session['participants']:
            raise HTTPException(status_code=403, detail='Not a participant')
        idea = Idea(idea=idea_in['idea'], idea_description=idea_in['idea_description'], created_by=current_user.email, idea_id=str(ObjectId())).dict()
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id)},
            {'$push': {'ideas': idea}},
            return_document=True
        )
        session['id'] = str(session['_id'])
        logger.info(f"Idea added to session {session_id} by {current_user.email}: {idea}")
        return Session(**session)
    except InvalidId:
        raise HTTPException(status_code=400, detail='Invalid session ID')

@router.post('/{session_id}/invite', response_model=Session)
async def invite_user(session_id: str, invitee: dict, current_user: User = Depends(get_current_user)):
    db = get_database()
    try:
        session = db.sessions.find_one({'_id': ObjectId(session_id)})
        if not session:
            raise HTTPException(status_code=404, detail='Session not found')
        if session['created_by'] != current_user.email:
            raise HTTPException(status_code=403, detail='Only creator can invite')
        user = db.users.find_one({'email': invitee['email']})
        if not user:
            raise HTTPException(status_code=404, detail='User not found')
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id)},
            {'$addToSet': {'participants': invitee['email']}},
            return_document=True
        )
        session['id'] = str(session['_id'])
        return Session(**session)
    except InvalidId:
        raise HTTPException(status_code=400, detail='Invalid session ID')

async def add_vote(session_id: str, idea_id: str, user_email: str, vote_type: str):
    db = get_database()
    try:
        logger.info(f"Attempting to add vote: session_id={session_id}, idea_id={idea_id}, user={user_email}, vote_type={vote_type}")
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id), 'ideas': {'$elemMatch': {'idea_id': idea_id}}},
            {
                '$push': {
                    'ideas.$[idea].votes': {'user': user_email, 'vote_type': vote_type, 'created_at': datetime.utcnow()}
                }
            },
            array_filters=[{'idea.idea_id': idea_id}],
            return_document=True
        )
        if session:
            logger.info(f"Vote added to idea {idea_id} in session {session_id}")
            return session
        logger.warning(f"No idea found with ID {idea_id} in session {session_id}")
        return None
    except Exception as e:
        logger.error(f"Error adding vote: {str(e)}")
        return None

async def add_comment(session_id: str, idea_id: str, user_email: str, content: str):
    db = get_database()
    try:
        logger.info(f"Attempting to add comment: session_id={session_id}, idea_id={idea_id}, user={user_email}, content={content}")
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id), 'ideas': {'$elemMatch': {'idea_id': idea_id}}},
            {
                '$push': {
                    'ideas.$[idea].comments': {'content': content, 'created_by': user_email, 'created_at': datetime.utcnow()}
                }
            },
            array_filters=[{'idea.idea_id': idea_id}],
            return_document=True
        )
        if session:
            logger.info(f"Comment added to idea {idea_id} in session {session_id}")
            return session
        logger.warning(f"No idea found with ID {idea_id} in session {session_id}")
        return None
    except Exception as e:
        logger.error(f"Error adding comment: {str(e)}")
        return None

async def add_refined_idea(session_id: str, idea_in: dict, user_email: str, refined_from: str, refinement_description: str):
    db = get_database()
    try:
        logger.info(f"Attempting to add refined idea: session_id={session_id}, user={user_email}, idea={idea_in['idea']}")
        new_idea = {
            'idea_id': str(ObjectId()),
            'idea': idea_in['idea'],
            'idea_description': idea_in['idea_description'],
            'created_by': user_email,
            'created_at': datetime.utcnow(),
            'votes': [],
            'comments': [],
            'refined_from': refined_from,
            'linked_to': user_email,
            'refinement_description': refinement_description
        }
        session = db.sessions.find_one_and_update(
            {'_id': ObjectId(session_id)},
            {'$push': {'ideas': new_idea}},
            return_document=True
        )
        if session:
            logger.info(f"Refined idea added to session {session_id}")
            return session
        logger.warning(f"Session not found or update failed for {session_id}")
        return None
    except Exception as e:
        logger.error(f"Error adding refined idea: {str(e)}")
        return None