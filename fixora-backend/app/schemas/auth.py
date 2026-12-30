"""Request/response shapes for auth (validated & documented automatically)."""
from pydantic import BaseModel, Field


class RequestOtpIn(BaseModel):
    phone: str = Field(..., examples=["+919876543210"])


class RequestOtpOut(BaseModel):
    message: str
    dev_code: str | None = None  # returned only in dev, so you can test without SMS


class VerifyOtpIn(BaseModel):
    phone: str
    code: str


class UserOut(BaseModel):
    id: int
    phone: str
    name: str
    email: str
    role: str

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
