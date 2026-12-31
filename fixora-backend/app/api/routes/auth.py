"""Phone + OTP authentication.

Flow: POST /auth/request-otp -> POST /auth/verify-otp (returns JWT) -> GET /auth/me.
In dev the OTP is returned in the response and printed to the console so you can
test without an SMS provider. Wire up MSG91/Twilio where the TODO is.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.security import create_access_token, generate_otp
from app.models.user import OtpCode, User
from app.schemas.auth import ProfileIn, RequestOtpIn, RequestOtpOut, TokenOut, UserOut, VerifyOtpIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/request-otp", response_model=RequestOtpOut)
def request_otp(body: RequestOtpIn, db: Session = Depends(get_db)):
    code = generate_otp()
    otp = OtpCode(
        phone=body.phone,
        code=code,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
    )
    db.add(otp)
    db.commit()
    # TODO: send `code` over SMS (MSG91 / Twilio). For now we log + return it in dev.
    print(f"[OTP] {body.phone} -> {code}")
    return RequestOtpOut(message="OTP sent", dev_code=code if settings.ENV == "dev" else None)


@router.post("/verify-otp", response_model=TokenOut)
def verify_otp(body: VerifyOtpIn, db: Session = Depends(get_db)):
    otp = db.scalars(
        select(OtpCode)
        .where(OtpCode.phone == body.phone, OtpCode.code == body.code, OtpCode.used.is_(False))
        .order_by(OtpCode.id.desc())
    ).first()

    expired = otp and otp.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc)
    if not otp or expired:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired OTP")

    otp.used = True
    user = db.scalars(select(User).where(User.phone == body.phone)).first()
    if not user:
        user = User(phone=body.phone)
        db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(str(user.id))
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(body: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.name, user.email = body.name, body.email
    db.commit()
    return user
