"""Request/response shapes for auth (validated & documented automatically)."""
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field, StringConstraints, model_validator


# Indian mobile numbers only: texting other countries is a common way to run up someone's SMS bill.
Phone = Annotated[str, Field(pattern=r"^\+91[6-9][0-9]{9}$", examples=["+919876543210"])]
EMAIL = r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}"
Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=120, pattern=f"^{EMAIL}$")]
Blank = Annotated[str, BeforeValidator(lambda v: v or "")]  # the app gets "" rather than null


class PhoneOrEmail(BaseModel):
    phone: Phone | None = None
    email: Email | None = None

    @model_validator(mode="after")
    def _one(self):
        if bool(self.phone) == bool(self.email):
            raise ValueError("Send a phone number or an email address")
        return self

    @property
    def to(self) -> str:
        return self.phone or self.email


class RequestOtpIn(PhoneOrEmail):
    use_sms: bool = False  # "I didn't get it on WhatsApp"


class RequestOtpOut(BaseModel):
    message: str
    dev_code: str | None = None  # returned only in dev, so you can test without SMS
    channel: Literal["whatsapp", "sms", "email", "screen"]
    can_use_sms: bool  # whether asking again with use_sms would help


class VerifyOtpIn(PhoneOrEmail):
    code: str = Field(pattern=r"^[0-9]{6}$")


class MethodsOut(BaseModel):
    """Ways to log in besides a phone number that work on this server."""

    email: bool
    google: bool
    apple: bool


class SocialStartIn(BaseModel):
    provider: Literal["google", "apple"]
    back: str = Field(max_length=300)  # the app's own address, to return to


class SocialStartOut(BaseModel):
    url: str
    key: str


class SocialFinishIn(BaseModel):
    code: str = Field(max_length=2000)
    key: str = Field(max_length=100)


class UserOut(BaseModel):
    id: int
    phone: Blank  # empty until someone who signed up by email adds one
    login_email: Blank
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
