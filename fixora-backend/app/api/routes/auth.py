"""Logging in: a 6-digit code to a phone or an email address, or Google / Apple. All end in a login token."""
from html import escape

from fastapi import APIRouter, Depends, Form, HTTPException, Request, status
from fastapi.responses import HTMLResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import BLOCKED, get_current_user, get_db, public_url
from app.api.pages import back_to_app, page
from app.core.config import settings
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.auth import (
    MethodsOut, ProfileIn, RequestOtpIn, RequestOtpOut, SocialFinishIn, SocialStartIn, SocialStartOut, TokenOut, UserOut, VerifyOtpIn,
)
from app.services import otp, social

router = APIRouter(prefix="/auth", tags=["auth"])


def _log_in(db: Session, column, value: str, **new) -> TokenOut:
    """Log in whoever proved they own this phone number or email, making their account the first time."""
    find = select(User).where(column == value)
    user = db.scalars(find).first()
    if not user:
        user = User(**{column.key: value}, **new)
        db.add(user)
        try:
            db.commit()
        except IntegrityError:  # logged in on two phones at once
            db.rollback()
            user = db.scalars(find).one()
    if user.blocked_at:
        raise HTTPException(status.HTTP_403_FORBIDDEN, BLOCKED)
    return TokenOut(access_token=create_access_token(str(user.id)), user=UserOut.model_validate(user))


@router.get("/methods", response_model=MethodsOut)
def methods():
    return MethodsOut(
        email=settings.ENV == "dev" or bool(settings.BREVO_API_KEY), google=social.is_on("google"), apple=social.is_on("apple")
    )


# --- 6-digit codes ------------------------------------------------------------


@router.post("/request-otp", response_model=RequestOtpOut)
def request_otp(body: RequestOtpIn, db: Session = Depends(get_db)):
    channel, dev_code = otp.send_code(db, body.to, body.use_sms)
    return RequestOtpOut(
        message="OTP sent", dev_code=dev_code, channel=channel,
        can_use_sms=channel == "whatsapp" and bool(settings.TWILIO_VERIFY_SID),
    )


@router.post("/verify-otp", response_model=TokenOut)
def verify_otp(body: VerifyOtpIn, db: Session = Depends(get_db)):
    otp.check_code(db, body.to, body.code)
    if body.phone:
        return _log_in(db, User.phone, body.phone)
    return _log_in(db, User.login_email, body.email, email=body.email)


@router.post("/link", response_model=UserOut)
def link(body: VerifyOtpIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Add a phone number to an account made by email, or the other way round. Then either one logs in to it."""
    what = "number" if body.phone else "email"
    if user.phone if body.phone else user.login_email:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Your account already has {'a' if body.phone else 'an'} {what}")
    otp.check_code(db, body.to, body.code)
    if body.phone:
        user.phone = body.phone
    else:
        user.login_email, user.email = body.email, user.email or body.email
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, f"That {what} already has its own Fixora account. Log out, then log in with it.")
    return user


# --- Google and Apple -----------------------------------------------------------


@router.post("/social/start", response_model=SocialStartOut)
def social_start(body: SocialStartIn, base_url: str = Depends(public_url)):
    url, key = social.start(body.provider, body.back, base_url)
    return SocialStartOut(url=url, key=key)


@router.post("/social/finish", response_model=TokenOut)
def social_finish(body: SocialFinishIn, db: Session = Depends(get_db)):
    email, name = social.finish(body.code, body.key)
    return _log_in(db, User.login_email, email, email=email, name=name)


@router.get("/google/callback", response_class=HTMLResponse, include_in_schema=False)
def google_callback(state: str, code: str = "", base_url: str = Depends(public_url)):
    opened = social.open_state(state)
    if not code:  # they pressed Cancel
        return back_to_app(social.way_back(opened, cancelled=1), "Login cancelled")
    return back_to_app(social.approve(opened, *social.google_person(code, base_url)), "You're almost in")


if settings.ENV == "dev":

    @router.get("/social/test", response_class=HTMLResponse, include_in_schema=False)
    def social_test_page(state: str):
        """DEV ONLY: stands in for Google's and Apple's login pages."""
        who = social.open_state(state)["provider"].title()
        return page(f"Test {who} login", f"""<b class="test">TEST: this is not {who}</b><h1>Continue with {who}</h1>
<p>Type any email to see how it works. Don't enter a password anywhere.</p>
<form method="post"><input type="hidden" name="state" value="{escape(state)}">
<input name="name" placeholder="Your name" required minlength="2" maxlength="80">
<input name="email" type="email" placeholder="you@example.com" required maxlength="120">
<button>Continue</button></form>""")

    @router.post("/social/test", response_class=HTMLResponse, include_in_schema=False)
    def social_test_login(state: str = Form(), email: str = Form(max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"), name: str = Form()):
        return back_to_app(social.approve(social.open_state(state), email, name), "You're almost in")


# --- Profile ----------------------------------------------------------------------


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(body: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.name, user.email = body.name, body.email
    db.commit()
    return user
