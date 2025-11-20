import asyncio
import pytest
import socketio
from fastapi.testclient import TestClient
from app.main import app
from app.database.mongodb import get_database

client = TestClient(app)
sio = socketio.Client()

@pytest.mark.asyncio
async def test_websocket_events():
    db = get_database()
    db.users.delete_one({'email': 'wsuser@example.com'})
    db.sessions.delete_one({'title': 'WebSocket Session'})
    
    # Register and login
    client.post(
        '/api/v1/auth/register',
        json={
            'email': 'wsuser@example.com',
            'password': 'Test1234!',
            'full_name': 'WebSocket User',
            'phone_number': '+12345678916'
        }
    )
    client.post(
        '/api/v1/auth/verify-phone',
        json={'phone_number': '+12345678916', 'code': '123456'}
    )
    login_response = client.post(
        '/api/v1/auth/login',
        data={'username': 'wsuser@example.com', 'password': 'Test1234!'},
        headers={'Content-Type': 'application/x-www-form-urlencoded'}
    )
    token = login_response.json()['access_token']
    
    # Create session
    create_response = client.post(
        '/api/v1/sessions/',
        json={'title': 'WebSocket Session', 'is_public': True},
        headers={'Authorization': f'Bearer {token}'}
    )
    session_id = create_response.json()['id']
    
    # Connect to WebSocket
    received = []
    @sio.on('join')
    def on_join(data):
        received.append(('join', data))
    @sio.on('new_idea')
    def on_new_idea(data):
        received.append(('new_idea', data))
    @sio.on('vote')
    def on_vote(data):
        received.append(('vote', data))
    @sio.on('comment')
    def on_comment(data):
        received.append(('comment', data))
    @sio.on('leave')
    def on_leave(data):
        received.append(('leave', data))
    
    sio.connect(f'http://localhost:8000', socketio_path='/socket.io', auth={'token': token})
    sio.emit('join', {'session_id': session_id})
    await asyncio.sleep(1)
    assert len(received) >= 1
    assert received[0][0] == 'join'
    assert received[0][1]['user'] == 'wsuser@example.com'
    
    # Test new_idea
    sio.emit('new_idea', {
        'session_id': session_id,
        'event': 'new_idea',
        'idea': 'Test Idea',
        'idea_description': 'Test Description'
    })
    await asyncio.sleep(1)
    assert len(received) >= 2
    assert received[1][0] == 'new_idea'
    assert received[1][1]['idea'] == 'Test Idea'
    
    # Test vote
    idea_id = received[1][1]['idea_id']
    sio.emit('vote', {
        'session_id': session_id,
        'event': 'vote',
        'idea_id': idea_id,
        'vote_type': 'up'
    })
    await asyncio.sleep(1)
    assert len(received) >= 3
    assert received[2][0] == 'vote'
    assert received[2][1]['vote_type'] == 'up'
    
    # Test comment
    sio.emit('comment', {
        'session_id': session_id,
        'event': 'comment',
        'idea_id': idea_id,
        'content': 'Great idea!'
    })
    await asyncio.sleep(1)
    assert len(received) >= 4
    assert received[3][0] == 'comment'
    assert received[3][1]['content'] == 'Great idea!'
    
    # Test refine_idea
    sio.emit('refine_idea', {
        'session_id': session_id,
        'event': 'refine_idea',
        'idea': 'Refined Idea',
        'idea_description': 'Refined Description',
        'refined_from': idea_id,
        'refinement_description': 'Clarified concept'
    })
    await asyncio.sleep(1)
    assert len(received) >= 5
    assert received[4][0] == 'new_idea'
    assert received[4][1]['refined_from'] == idea_id
    
    # Disconnect
    sio.disconnect()
    await asyncio.sleep(1)
    assert len(received) >= 6
    assert received[5][0] == 'leave'