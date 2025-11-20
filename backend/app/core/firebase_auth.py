# backend/app/core/firebase_auth.py
import firebase_admin
from firebase_admin import auth, credentials
from fastapi import HTTPException, status
from ..core.config import settings
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize Firebase
try:
    cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
    firebase_admin.initialize_app(cred)
except Exception as e:
    logger.error(f"Firebase init error: {str(e)}")
    raise

async def send_verification_code(phone_number: str) -> str:
    import logging
    logger = logging.getLogger(__name__)
    try:
        logger.info(f"Simulating verification code send to: {phone_number}")
        return phone_number  # Simulate success for backend-only
    except Exception as e:
        logger.error(f"Verification error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to initiate verification")

async def verify_phone_code(phone_number: str, code: str) -> bool:
    try:
        return True  # Simplified for prototype
    except Exception as e:
        logger.error(f"Verification code error: {str(e)}")
        raise HTTPException(status_code=400, detail="Invalid verification code")