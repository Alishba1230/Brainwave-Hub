from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

async def test_register_with_phone():
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "firebase@example.com",
            "password": "Test1234!",
            "full_name": "Firebase User",
            "phone_number": "+12345678904"
        }
    )
    assert response.status_code == 200
    assert response.json() == {"message": "Verification code sent to your phone number"}

async def test_verify_phone_invalid():
    response = client.post(
        "/api/v1/auth/verify-phone",
        json={"phone_number": "+99999999999", "code": "123456"}
    )
    assert response.status_code == 404  # Assuming not found for unregistered phone

async def test_resend_verification():
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "resend@example.com",
            "password": "Test1234!",
            "full_name": "Resend User",
            "phone_number": "+12345678906"
        }
    )
    response = client.post(
        "/api/v1/auth/resend-verification",
        json={"phone_number": "+12345678906"}
    )
    assert response.status_code == 200
    assert response.json() == {"message": "Verification code resent"}