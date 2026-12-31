"""Login codes.

- With WhatsApp keys, the code goes to WhatsApp. If that fails, or the person asks, it goes by SMS.
- Codes for an email address go out through Brevo.
- For SMS, Twilio Verify makes, sends and checks the code.
- DEMO_PHONES get no message and log in with DEMO_CODE: for showing the app to others.
- On a development server that can't send it, the code is shown in the app.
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
from app.services import email, whatsapp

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


def _check_limits(db: Session, to: str, sending: bool) -> None:
    """Every message costs money, and unlimited requests would let someone annoy a stranger."""
    now = _now()
    sent = select(func.count()).select_from(OtpCode)
    if db.scalar(sent.where(OtpCode.sent_to == to, OtpCode.created_at > now - timedelta(seconds=WAIT_SECONDS))):
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, f"Please wait {WAIT_SECONDS} seconds before asking for another code")
    if db.scalar(sent.where(OtpCode.sent_to == to, OtpCode.created_at > now - timedelta(hours=1))) >= MAX_PER_HOUR:
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, "That's too many codes. Please try again in an hour.")
    if "@" in to:
        same_kind, limit = OtpCode.by_email, settings.EMAIL_DAILY_LIMIT
    else:
        same_kind, limit = OtpCode.by_sms | OtpCode.by_whatsapp, settings.SMS_DAILY_LIMIT
    if sending and db.scalar(sent.where(same_kind, OtpCode.created_at > now - timedelta(days=1))) >= limit:
        log.error("Daily limit for login codes reached: %s", "email" if "@" in to else "phone")
        raise _fail(status.HTTP_429_TOO_MANY_REQUESTS, "We can't send more codes today. Please try again tomorrow.")


def _channel(to: str, use_sms: bool) -> str:
    """The best way to send a code there; "screen" if there is none."""
    if "@" in to:
        return "email" if settings.BREVO_API_KEY else "screen"
    can_sms = bool(settings.TWILIO_VERIFY_SID)
    if settings.WHATSAPP_PHONE_ID and not (use_sms and can_sms):
        return "whatsapp"
    return "sms" if can_sms or to in settings.demo_phones else "screen"


def send_code(db: Session, to: str, use_sms: bool = False) -> tuple[str, str | None]:
    """`to` is a phone number or an email address.

    Returns how the code was sent, and the code itself only if a development server couldn't send it.
    """
    demo, dev = to in settings.demo_phones, settings.ENV == "dev"
    channel = _channel(to, use_sms)
    if channel == "screen" and not dev:
        raise _fail(status.HTTP_503_SERVICE_UNAVAILABLE, "Login codes aren't available yet. Please try again later.")

    sending = channel != "screen" and not demo
    if sending or not dev:
        _check_limits(db, to, sending)
    row = OtpCode(
        sent_to=to,
        code=settings.DEMO_CODE if demo else f"{secrets.randbelow(1_000_000):06d}",
        by_sms=sending and channel == "sms",
        by_whatsapp=sending and channel == "whatsapp",
        by_email=sending and channel == "email",
        expires_at=_now() + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
    )
    db.add(row)
    db.commit()  # counted before sending, so failures can't be used to get round the limits
    if demo:
        return channel, None  # looks like any other number, so nobody can find the demo ones

    if channel == "whatsapp" and whatsapp.send_code(to, row.code):
        if settings.TWILIO_VERIFY_SID:
            channel, row.by_sms, row.by_whatsapp = "sms", True, False
            db.commit()
        elif dev:
            channel = "screen"
        else:
            raise _fail(status.HTTP_502_BAD_GATEWAY, "We couldn't send a WhatsApp message to that number. Please try again.")
    if channel == "email" and email.send_code(to, row.code):
        if not dev:
            raise _fail(status.HTTP_502_BAD_GATEWAY, "We couldn't send an email to that address. Please check it and try again.")
        channel = "screen"
    if channel == "sms":
        r = _twilio("Verifications", {"To": to, "Channel": "sms"})
        if r.status_code >= 400:
            log.error("Twilio refused to send: %s %s", r.status_code, r.text[:300])
            raise _fail(status.HTTP_502_BAD_GATEWAY, "We couldn't send a code to that number. Please check it and try again.")
    return channel, row.code if channel == "screen" else None


def check_code(db: Session, to: str, code: str) -> None:
    """Raises if the code is wrong. Each code allows a few tries and works once."""
    row = db.scalars(select(OtpCode).where(OtpCode.sent_to == to).order_by(OtpCode.id.desc())).first()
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
        r = _twilio("VerificationCheck", {"To": to, "Code": code})
        right = r.status_code < 400 and r.json().get("status") == "approved"
    else:
        right = secrets.compare_digest(row.code.encode(), code.encode())
    used = right and db.execute(
        update(OtpCode).where(OtpCode.id == row.id, OtpCode.used.is_(False)).values(used=True)
    ).rowcount == 1
    db.commit()
    if not used:
        raise _fail(status.HTTP_400_BAD_REQUEST, WRONG)
