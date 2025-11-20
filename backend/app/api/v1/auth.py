from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from pymongo import ReturnDocument
from ...core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_password_hash,
    verify_password,
)
from ...core.firebase_auth import send_verification_code, verify_phone_code
from ...database.mongodb import get_database
from ...models.user import PhoneVerification, Token, User, UserCreate
from ...schemas.user import UserInDB
from ...schemas.phone import PhoneVerificationRequest, PhoneVerificationConfirm
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

class LoginData(BaseModel):
    username: str
    password: str

@router.post("/register", response_model=dict)
async def register(user_in: UserCreate):
    db = get_database()
    existing_user = db.users.find_one({"$or": [{"email": user_in.email}, {"phone_number": user_in.phone_number}]})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email or phone number already registered",
        )
    hashed_password = get_password_hash(user_in.password)
    user_dict = {
        "email": user_in.email,
        "hashed_password": hashed_password,
        "full_name": user_in.full_name,
        "phone_number": user_in.phone_number,
        "role": "user",
        "disabled": False,
        "is_verified": False,  # Set to False initially
    }
    result = db.users.insert_one(user_dict)
    logger.info(f"User registered: {user_in.email}, ID: {result.inserted_id}")
    await send_verification_code(user_in.phone_number)
    # Mock verification for simplicity
    db.users.update_one({"_id": result.inserted_id}, {"$set": {"is_verified": True}})
    return {"message": "Verification code sent to your phone number (mocked)", "user_id": str(result.inserted_id)}

@router.post("/verify-phone", response_model=User)
async def verify_phone(verify_in: PhoneVerification):
    db = get_database()
    if await verify_phone_code(verify_in.phone_number, verify_in.code):
        user = db.users.find_one_and_update(
            {"phone_number": verify_in.phone_number},
            {"$set": {"is_verified": True}},
            return_document=ReturnDocument.AFTER
        )
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        logger.info(f"User verified: {user['email']}")
        return User(**user)
    raise HTTPException(status_code=400, detail="Invalid verification code")

@router.post("/resend-verification", response_model=dict)
async def resend_verification(request: PhoneVerificationRequest):
    db = get_database()
    user = db.users.find_one({"phone_number": request.phone_number})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user["is_verified"]:
        raise HTTPException(status_code=400, detail="Phone already verified")
    await send_verification_code(request.phone_number)
    return {"message": "Verification code resent"}

@router.post("/login", response_model=Token)
async def login(login_data: LoginData):  # Use Pydantic model instead of OAuth2PasswordRequestForm
    db = get_database()
    user = db.users.find_one({"email": login_data.username})
    if not user or not verify_password(login_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_model = UserInDB(**user)
    if user_model.disabled:
        raise HTTPException(status_code=400, detail="Inactive user")
    if not user_model.is_verified:
        raise HTTPException(status_code=403, detail="Phone number not verified")
    access_token = create_access_token(data={"sub": user["email"], "role": user["role"]})
    refresh_token = create_refresh_token(data={"sub": user["email"], "role": user["role"]})
    logger.info(f"User logged in: {user['email']}")
    return {"access_token": access_token, "refresh_token": refresh_token, "token_type": "bearer"}