from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator
from pydantic.config import ConfigDict

class UserBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    phone_number: str

    @field_validator("phone_number")
    def validate_phone(cls, v):
        import re
        if not re.match(r"^\+\d{10,15}$", v):
            raise ValueError("Invalid phone number format")
        return v

class UserCreate(UserBase):
    password: str



class PhoneVerification(BaseModel):
    phone_number: str
    code: str

class User(UserBase):
    role: str = "user"
    disabled: bool = False
    is_verified: bool = False

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None


    