"""Phone + OTP login: POST /auth/request-otp, then POST /auth/verify-otp, which returns a login token."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.auth import ProfileIn, RequestOtpIn, RequestOtpOut, TokenOut, UserOut, VerifyOtpIn
from app.services import otp

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/request-otp", response_model=RequestOtpOut)
def request_otp(body: RequestOtpIn, db: Session = Depends(get_db)):
    channel, dev_code = otp.send_code(db, body.phone, body.use_sms)
    return RequestOtpOut(
        message="OTP sent", dev_code=dev_code, channel=channel,
        can_use_sms=channel == "whatsapp" and bool(settings.TWILIO_VERIFY_SID),
    )


@router.post("/verify-otp", response_model=TokenOut)
def verify_otp(body: VerifyOtpIn, db: Session = Depends(get_db)):
    otp.check_code(db, body.phone, body.code)
    find = select(User).where(User.phone == body.phone)
    user = db.scalars(find).first()
    if not user:
        user = User(phone=body.phone)
        db.add(user)
        try:
            db.commit()
        except IntegrityError:  # logged in on two phones at once
            db.rollback()
            user = db.scalars(find).one()
    return TokenOut(access_token=create_access_token(str(user.id)), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(body: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.name, user.email = body.name, body.email
    db.commit()
    return user
