"""Request/response shapes for auth (validated & documented automatically)."""
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints


# Indian mobile numbers only: texting other countries is a common way to run up someone's SMS bill.
Phone = Annotated[str, Field(pattern=r"^\+91[6-9][0-9]{9}$", examples=["+919876543210"])]


class RequestOtpIn(BaseModel):
    phone: Phone
    use_sms: bool = False  # "I didn't get it on WhatsApp"


class RequestOtpOut(BaseModel):
    message: str
    dev_code: str | None = None  # returned only in dev, so you can test without SMS
    channel: Literal["whatsapp", "sms", "screen"]
    can_use_sms: bool  # whether asking again with use_sms would help


class VerifyOtpIn(BaseModel):
    phone: Phone
    code: str = Field(pattern=r"^[0-9]{6}$")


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
