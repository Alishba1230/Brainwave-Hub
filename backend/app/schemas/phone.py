# backend/app/schemas/phone.py
from pydantic import BaseModel

class PhoneVerificationRequest(BaseModel):
    phone_number: str

class PhoneVerificationConfirm(BaseModel):
    phone_number: str
    code: str