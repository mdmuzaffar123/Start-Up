"""Request/response shapes for auth (validated & documented automatically)."""
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints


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


class ProfileIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120, pattern=r"^([^@\s]+@[^@\s]+\.[^@\s]+)?$")] = ""


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
