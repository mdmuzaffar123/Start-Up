"""JWT tokens and OTP helpers."""
import random
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings


def create_access_token(subject: str) -> str:
    """Make a signed JWT whose `sub` is the user id."""
    now = datetime.now(timezone.utc)
    payload = {"sub": subject, "iat": now, "exp": now + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)}
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")


def decode_token(token: str) -> str | None:
    """Return the `sub` (user id) if the token is valid, else None."""
    try:
        data = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
        return data.get("sub")
    except jwt.PyJWTError:
        return None


def generate_otp() -> str:
    """A 6-digit one-time code."""
    return f"{random.randint(0, 999999):06d}"
