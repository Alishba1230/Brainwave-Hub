# backend/app/schemas/user.py
from typing import Optional
from pydantic import BaseModel, EmailStr

class UserInDB(BaseModel):
    email: EmailStr
    hashed_password: str
    role: str = "user"
    full_name: Optional[str] = None
    phone_number: Optional[str] = None
    is_verified: bool = False
    disabled: Optional[bool] = False

    class Config:
        arbitrary_types_allowed = True