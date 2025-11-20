from fastapi.testclient import TestClient
from app.main import app
from app.database.mongodb import get_database

client = TestClient(app)

async def test_register():
    # Clean up before test
    db = get_database()
    db.users.delete_one({"email": "testauth@example.com"})
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "testauth@example.com",
            "password": "Test1234!",
            "full_name": "Test Auth",
            "phone_number": "+12345678902"
        }
    )
    assert response.status_code == 200
    assert response.json() == {"message": "Verification code sent to your phone number"}

async def test_verify_phone():
    # Clean up before test
    db = get_database()
    db.users.delete_one({"email": "verify@example.com"})
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "verify@example.com",
            "password": "Test1234!",
            "full_name": "Verify User",
            "phone_number": "+12345678903"
        }
    )
    response = client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+12345678903", "code": "123456"}
    )
    assert response.status_code == 200
    assert response.json()["is_verified"] is True  # Use is for boolean