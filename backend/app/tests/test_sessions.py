# backend/app/tests/test_sessions.py
from fastapi.testclient import TestClient
from app.main import app
from app.database.mongodb import get_database

client = TestClient(app)

async def test_create_public_session():
    db = get_database()
    db.users.delete_one({"email": "publicuser@example.com"})
    db.sessions.delete_one({"title": "Public Session"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "publicuser@example.com",
            "password": "Test1234!",
            "full_name": "Public User",
            "phone_number": "+12345678907"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678907", "code": "123456"}
    )
    login_response = client.post(
        "/api/v1/auth/login",
        data={"username": "publicuser@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    token = login_response.json()["access_token"]
    response = client.post(
        "/api/v1/sessions/",
        json={"title": "Public Session", "description": "Open to all", "is_public": True},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["title"] == "Public Session"
    assert response.json()["is_public"] is True
    assert "publicuser@example.com" in response.json()["participants"]

async def test_create_private_session():
    db = get_database()
    db.users.delete_one({"email": "privateuser@example.com"})
    db.sessions.delete_one({"title": "Private Session"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "privateuser@example.com",
            "password": "Test1234!",
            "full_name": "Private User",
            "phone_number": "+12345678908"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678908", "code": "123456"}
    )
    login_response = client.post(
        "/api/v1/auth/login",
        data={"username": "privateuser@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    token = login_response.json()["access_token"]
    response = client.post(
        "/api/v1/sessions/",
        json={"title": "Private Session", "description": "Invite only", "is_public": False},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["title"] == "Private Session"
    assert response.json()["is_public"] is False

async def test_join_public_session():
    db = get_database()
    db.users.delete_one({"email": "joinpublic@example.com"})
    db.users.delete_one({"email": "creatorpublic@example.com"})
    db.sessions.delete_one({"title": "Public Join Session"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "creatorpublic@example.com",
            "password": "Test1234!",
            "full_name": "Creator Public",
            "phone_number": "+12345678909"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678909", "code": "123456"}
    )
    login_creator = client.post(
        "/api/v1/auth/login",
        data={"username": "creatorpublic@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    creator_token = login_creator.json()["access_token"]
    create_response = client.post(
        "/api/v1/sessions/",
        json={"title": "Public Join Session", "is_public": True},
        headers={"Authorization": f"Bearer {creator_token}"}
    )
    session_id = create_response.json()["id"]
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "joinpublic@example.com",
            "password": "Test1234!",
            "full_name": "Join Public",
            "phone_number": "+12345678910"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678910", "code": "123456"}
    )
    login_joiner = client.post(
        "/api/v1/auth/login",
        data={"username": "joinpublic@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    joiner_token = login_joiner.json()["access_token"]
    response = client.post(
        f"/api/v1/sessions/{session_id}/join",
        headers={"Authorization": f"Bearer {joiner_token}"}
    )
    assert response.status_code == 200
    assert "joinpublic@example.com" in response.json()["participants"]

async def test_join_private_session_invited():
    db = get_database()
    db.users.delete_one({"email": "joinprivate@example.com"})
    db.users.delete_one({"email": "creatorprivate@example.com"})
    db.sessions.delete_one({"title": "Private Join Session"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "creatorprivate@example.com",
            "password": "Test1234!",
            "full_name": "Creator Private",
            "phone_number": "+12345678911"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678911", "code": "123456"}
    )
    login_creator = client.post(
        "/api/v1/auth/login",
        data={"username": "creatorprivate@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    creator_token = login_creator.json()["access_token"]
    create_response = client.post(
        "/api/v1/sessions/",
        json={"title": "Private Join Session", "is_public": False},
        headers={"Authorization": f"Bearer {creator_token}"}
    )
    session_id = create_response.json()["id"]
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "joinprivate@example.com",
            "password": "Test1234!",
            "full_name": "Join Private",
            "phone_number": "+12345678912"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678912", "code": "123456"}
    )
    client.post(
        f"/api/v1/sessions/{session_id}/invite",
        json={"email": "joinprivate@example.com"},
        headers={"Authorization": f"Bearer {creator_token}"}
    )
    login_joiner = client.post(
        "/api/v1/auth/login",
        data={"username": "joinprivate@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    joiner_token = login_joiner.json()["access_token"]
    response = client.post(
        f"/api/v1/sessions/{session_id}/join",
        headers={"Authorization": f"Bearer {joiner_token}"}
    )
    assert response.status_code == 200
    assert "joinprivate@example.com" in response.json()["participants"]

async def test_join_private_session_uninvited():
    db = get_database()
    db.users.delete_one({"email": "uninvitedd@example.com"})
    db.users.delete_one({"email": "creatoruninvited@example.com"})
    db.sessions.delete_one({"title": "Uninvited Session"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "creatoruninvited@example.com",
            "password": "Test1234!",
            "full_name": "Creator Uninvited",
            "phone_number": "+12345678913"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678913", "code": "123456"}
    )
    login_creator = client.post(
        "/api/v1/auth/login",
        data={"username": "creatoruninvited@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    creator_token = login_creator.json()["access_token"]
    create_response = client.post(
        "/api/v1/sessions/",
        json={"title": "Uninvited Session", "is_public": False},
        headers={"Authorization": f"Bearer {creator_token}"}
    )
    session_id = create_response.json()["id"]
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "uninvited@example.com",
            "password": "Test1234!",
            "full_name": "Uninvited User",
            "phone_number": "+12345678914"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678914", "code": "123456"}
    )
    login_uninvited = client.post(
        "/api/v1/auth/login",
        data={"username": "uninvited@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    uninvited_token = login_uninvited.json()["access_token"]
    response = client.post(
        f"/api/v1/sessions/{session_id}/join",
        headers={"Authorization": f"Bearer {uninvited_token}"}
    )
    assert response.status_code == 403

async def test_add_idea():
    db = get_database()
    db.users.delete_one({"email": "ideauser@example.com"})
    db.sessions.delete_one({"title": "Idea Session"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "ideauser@example.com",
            "password": "Test1234!",
            "full_name": "Idea User",
            "phone_number": "+12345678915"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678915", "code": "123456"}
    )
    login_response = client.post(
        "/api/v1/auth/login",
        data={"username": "ideauser@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    token = login_response.json()["access_token"]
    create_response = client.post(
        "/api/v1/sessions/",
        json={"title": "Idea Session", "is_public": True},
        headers={"Authorization": f"Bearer {token}"}
    )
    session_id = create_response.json()["id"]
    response = client.post(
        f"/api/v1/sessions/{session_id}/ideas",
        json={'idea': 'Great idea!', 'idea_description': 'This will improve user engagement.'},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()['ideas'][0]['idea'] == 'Great idea!'
    assert response.json()['ideas'][0]['idea_description'] == 'This will improve user engagement.'