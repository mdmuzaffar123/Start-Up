"""Shared dependencies: DB session + current authenticated user."""
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import decode_token
from app.models.user import User


BLOCKED = "This account is blocked. Please contact Fixora."


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def public_url(request: Request) -> str:
    """This server's address, as other people reach it."""
    return (settings.PUBLIC_URL or settings.RENDER_EXTERNAL_URL or str(request.base_url)).rstrip("/")


bearer = HTTPBearer(auto_error=True)
maybe_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    sub = decode_token(creds.credentials)
    if not sub:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    user = db.get(User, int(sub))
    if not user or user.deleted_at:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    if user.blocked_at:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, BLOCKED)
    return user


def get_user_or_none(
    creds: HTTPAuthorizationCredentials | None = Depends(maybe_bearer), db: Session = Depends(get_db)
) -> User | None:
    """For things that also work before logging in. An expired login still has to be refused."""
    return get_current_user(creds, db) if creds else None
