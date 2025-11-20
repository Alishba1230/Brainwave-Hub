# backend/app/middleware/auth.py
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from ..core.security import decode_token, oauth2_scheme
from ..models.user import TokenData
from ..schemas.user import UserInDB
from ..database.mongodb import get_database

async def get_current_user(token: str = Depends(oauth2_scheme)) -> UserInDB:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    email: str = payload.get("sub")
    role: str = payload.get("role")
    token_type: str = payload.get("type")
    if email is None or token_type != "access":
        raise credentials_exception
    db = get_database()
    user = db.users.find_one({"email": email})
    if user is None:
        raise credentials_exception
    user_model = UserInDB(**user)
    if user_model.disabled:
        raise HTTPException(status_code=400, detail="Inactive user")
    if not user_model.is_verified:
        raise HTTPException(status_code=403, detail="Phone number not verified")
    return user_model

async def get_current_active_admin(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return current_user