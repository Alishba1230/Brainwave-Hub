from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

async def test_read_users_me():
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "user@example.com",
            "password": "Test1234!",
            "full_name": "Test User",
            "phone_number": "+12345678905"
        }
    )
    client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678905", "code": "123456"}
    )
    login_response = client.post(
        "/api/v1/auth/login",
        data={"username": "user@example.com", "password": "Test1234!"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    token = login_response.json()["access_token"]
    response = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["email"] == "user@example.com"