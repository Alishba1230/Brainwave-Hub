# backend/app/api/v1/users.py
from fastapi import APIRouter, Depends, HTTPException, status
from ...database.mongodb import get_database
from ...models.user import User
from ...schemas.user import UserInDB
from ...middleware.auth import get_current_user, get_current_active_admin

router = APIRouter()

@router.get("/me", response_model=User)
async def read_users_me(current_user: UserInDB = Depends(get_current_user)):
    return User(**current_user.dict())

@router.get("/{email}", response_model=User)
async def read_user(email: str, current_user: UserInDB = Depends(get_current_active_admin)):
    db = get_database()
    user = db.users.find_one({"email": email})
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return User(**user)