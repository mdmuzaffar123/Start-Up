"""Login codes.

- With Twilio keys, Twilio Verify makes, sends and checks the code.
- DEMO_PHONES get no SMS and log in with DEMO_CODE: for showing the app to others.
- On a development server without Twilio, the code is shown in the app.
"""
import logging
import secrets
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import OtpCode

log = logging.getLogger("fixora.otp")

WAIT_SECONDS = 30
MAX_PER_HOUR = 5
MAX_TRIES = 5
WRONG = "That code is wrong or has expired"


def _fail(code: int, message: str) -> HTTPException:
    return HTTPException(code, message)


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _twilio(path: str, data: dict) -> httpx.Response:
    try:
        return httpx.post(
            f"https://verify.twilio.com/v2/Services/{settings.TWILIO_VERIFY_SID}/{path}",
            data=data, auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN), timeout=15,
        )
    except httpx.HTTPError as e:
        log.error("Twilio %s: %r", path, e)
        raise _fail(status.HTTP_502_BAD_GATEWAY, "Couldn't reach the SMS service. Please try again.")


def _check_limits(db: Session, phone: str, sms: bool) -> None:
    """Every SMS costs money, and unlimited requests would let someone annoy a stranger."""
    now = _now()
    sent = select(func.count()).select_from(OtpCode)
    if db.scalar(sent.where(OtpCode.phone == phone, OtpCode.created_at > now - timedelta(seconds=WAIT_SECONDS))):
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, f"Please wait {WAIT_SECONDS} seconds before asking for another code")
    if db.scalar(sent.where(OtpCode.phone == phone, OtpCode.created_at > now - timedelta(hours=1))) >= MAX_PER_HOUR:
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, "Too many codes for this number. Please try again in an hour.")
    if sms and db.scalar(sent.where(OtpCode.by_sms, OtpCode.created_at > now - timedelta(days=1))) >= settings.SMS_DAILY_LIMIT:
        log.error("SMS_DAILY_LIMIT reached")
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, "We can't send more codes today. Please try again tomorrow.")


def send_code(db: Session, phone: str) -> str | None:
    """Returns the code only on a development server without SMS."""
    demo = phone in settings.demo_phones
    sms = bool(settings.TWILIO_VERIFY_SID) and not demo
    if not demo and not sms and settings.ENV != "dev":
        raise _fail(status.HTTP_503_SERVICE_UNAVAILABLE, "Login by SMS isn't available yet. Please try again later.")
    if settings.ENV != "dev" or sms:
        _check_limits(db, phone, sms)

    code = "" if sms else settings.DEMO_CODE if demo else f"{secrets.randbelow(1_000_000):06d}"
    row = OtpCode(phone=phone, code=code, by_sms=sms, expires_at=_now() + timedelta(minutes=settings.OTP_EXPIRE_MINUTES))
    db.add(row)
    db.commit()  # counted before sending, so failures can't be used to get round the limits
    if sms:
        r = _twilio("Verifications", {"To": phone, "Channel": "sms"})
        if r.status_code >= 400:
            log.error("Twilio refused to send: %s %s", r.status_code, r.text[:300])
            raise _fail(status.HTTP_502_BAD_GATEWAY, "We couldn't send a code to that number. Please check it and try again.")
    return code if settings.ENV == "dev" and not sms and not demo else None


def check_code(db: Session, phone: str, code: str) -> None:
    """Raises if the code is wrong. Each code allows a few tries and works once."""
    row = db.scalars(select(OtpCode).where(OtpCode.phone == phone).order_by(OtpCode.id.desc())).first()
    if not row or row.used or row.expires_at < _now():
        raise _fail(status.HTTP_400_BAD_REQUEST, WRONG)
    counted = db.execute(
        update(OtpCode)
        .where(OtpCode.id == row.id, OtpCode.tries < MAX_TRIES)
        .values(tries=OtpCode.tries + 1)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    if counted.rowcount != 1:
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong codes. Please ask for a new one.")
    if row.by_sms:
        r = _twilio("VerificationCheck", {"To": phone, "Code": code})
        right = r.status_code < 400 and r.json().get("status") == "approved"
    else:
        right = secrets.compare_digest(row.code.encode(), code.encode())
    used = right and db.execute(
        update(OtpCode).where(OtpCode.id == row.id, OtpCode.used.is_(False)).values(used=True)
    ).rowcount == 1
    db.commit()
    if not used:
        raise _fail(status.HTTP_400_BAD_REQUEST, WRONG)
