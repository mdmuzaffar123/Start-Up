"""Taking and returning money.

Online payments use Razorpay payment links: the customer pays on Razorpay's page, so
card and UPI details never touch this server. We never believe the app or the browser
that a payment worked; we always ask Razorpay.

Without Razorpay keys, a development server uses its own pretend payment page ("demo").
"""
import logging
import secrets
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.booking import CANCELLED, Booking
from app.models.gift import GiftCard
from app.models.partner import Settlement
from app.models.payment import Payment
from app.models.rules import Rules
from app.models.user import User
from app.services import gifts, wallet
from app.services.notify import notify
from app.services.pricing import rules

log = logging.getLogger("fixora.payments")

PLUS_DAYS = {"3m": 91, "12m": 365}
LINK_MINUTES = 20  # Razorpay needs at least 15
REUSE_MINUTES = 12

LABELS = {"booking": "Booking", "tip": "Tip for", "topup": "Money added", "plus": "Fixora Plus", "gift": "Gift card", "settle": "Settling up"}


def plus_plans(r: Rules) -> list[dict]:
    prices = {"3m": r.plus_price_3m, "12m": r.plus_price_12m}
    return [{"id": id, "days": days, "price": prices[id]} for id, days in PLUS_DAYS.items()]


def plus_price(db: Session, plan: str) -> int:
    return next(p["price"] for p in plus_plans(rules(db)) if p["id"] == plan)


def provider() -> str | None:
    """How online payments work on this server, or None if they don't."""
    if settings.RAZORPAY_KEY_ID:
        return "razorpay"
    return "demo" if settings.ENV == "dev" else None


def is_test_mode() -> bool:
    """No real money moves."""
    return provider() == "demo" or settings.RAZORPAY_KEY_ID.startswith("rzp_test_")


def _razorpay(method: str, path: str, body: dict | None = None) -> dict:
    try:
        r = httpx.request(
            method, f"https://api.razorpay.com/v1{path}", json=body, timeout=15,
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
        )
        r.raise_for_status()
        return r.json()
    except httpx.HTTPStatusError as e:
        log.error("Razorpay %s %s: %s %s", method, path, e.response.status_code, e.response.text[:300])
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The payment service refused that. Please try again.")
    except (httpx.HTTPError, ValueError) as e:
        log.error("Razorpay %s %s: %r", method, path, e)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The payment service isn't responding. Please try again.")


# --- Paying ------------------------------------------------------------------


def _label(payment: Payment, code: str | None) -> str:
    return f"{LABELS[payment.purpose]} {code}" if code else LABELS[payment.purpose]


def start_online(db: Session, user: User, payment: Payment, code: str | None, base_url: str, card: GiftCard | None = None) -> Payment:
    """Make a page for the customer to pay on. Asking again soon gives the same page."""
    how = provider()
    if not how:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Online payment isn't available yet")
    recent = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=REUSE_MINUTES)
    same = select(Payment).where(
        Payment.user_id == user.id, Payment.purpose == payment.purpose, Payment.booking_id == payment.booking_id,
        Payment.plan == payment.plan, Payment.amount == payment.amount, Payment.provider == how,
        Payment.status == "created", Payment.created_at > recent,
    )
    # Two gift cards for the same amount are two cards.
    if not card and (already := db.scalars(same.order_by(Payment.id.desc())).first()):
        return already

    payment.provider = how
    if how == "demo":
        payment.url = f"{base_url}/payments/demo/{payment.ref}"
    else:
        link = _razorpay("POST", "/payment_links", {
            "amount": payment.amount * 100,  # paise
            "currency": "INR",
            "reference_id": payment.ref,
            "description": f"Fixora: {_label(payment, code)}",
            "customer": {"name": user.name or "Fixora customer"} | ({"contact": user.phone} if user.phone else {"email": user.login_email}),
            "notify": {"sms": False, "email": False},
            "reminder_enable": False,
            "expire_by": int((datetime.now(timezone.utc) + timedelta(minutes=LINK_MINUTES)).timestamp()),
            "callback_url": f"{base_url}/payments/done",
            "callback_method": "get",
        })
        payment.provider_link, payment.url = link["id"], link["short_url"]
    db.add(payment)
    if card:
        db.flush()
        card.payment_id = payment.id
        db.add(card)
    db.commit()
    return payment


def pay_from_wallet(db: Session, payment: Payment, code: str | None) -> Payment:
    wallet.debit(db, payment.user_id, payment.amount, _label(payment, code))
    payment.provider, payment.status = "wallet", "paid"
    db.add(payment)
    db.flush()
    if not _apply(db, payment):
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This has already been paid, or can't be paid any more")
    db.commit()
    return payment


def new_payment(user: User, purpose: str, amount: int, booking_id: int | None = None, plan: str | None = None) -> Payment:
    return Payment(
        ref=secrets.token_urlsafe(16), user_id=user.id, purpose=purpose, amount=amount, booking_id=booking_id, plan=plan
    )


def check(db: Session, payment: Payment) -> Payment:
    """Ask Razorpay how a payment is going, and act on the answer."""
    if payment.status == "created" and payment.provider == "razorpay":
        link = _razorpay("GET", f"/payment_links/{payment.provider_link}")
        if link["status"] == "paid" and link["amount_paid"] >= payment.amount * 100:
            settle(db, payment, link["payments"][0]["payment_id"])
        elif link["status"] in ("expired", "cancelled"):
            payment.status = "expired"
            db.commit()
    return payment


def settle(db: Session, payment: Payment, provider_payment: str) -> None:
    """The money arrived. Safe to call twice or at the same time: it only counts once."""
    if payment.booking_id:  # cancelling locks the booking first too, so they can't block each other
        db.execute(select(Booking.id).where(Booking.id == payment.booking_id).with_for_update())
    won = db.execute(
        update(Payment)
        .where(Payment.id == payment.id, Payment.status == "created")
        .values(status="paid", provider_payment=provider_payment)
        .execution_options(synchronize_session=False)
    )
    if won.rowcount != 1:
        db.rollback()
        return
    db.refresh(payment)
    if not _apply(db, payment):  # paid twice, or paid for a booking that was cancelled meanwhile
        payment.status = "refund_due"
    db.commit()
    send_refund(db, payment)


def _apply(db: Session, payment: Payment) -> bool:
    """Give the customer what they paid for. False if that isn't possible any more."""
    if payment.purpose == "topup":
        wallet.credit(db, payment.user_id, payment.amount, LABELS["topup"])
        return True

    if payment.purpose == "gift":
        gifts.paid(db, payment)
        return True

    if payment.purpose == "settle":  # a professional paying Fixora's share of money they collected
        db.add(Settlement(partner_id=payment.user_id, amount=payment.amount, note=f"Paid online {payment.id}"))
        notify(db, payment.user_id, f"₹{payment.amount:,} received", "Thank you. Your balance is up to date.", "/partner/earnings")
        return True

    if payment.purpose == "plus":
        user = db.scalars(select(User).where(User.id == payment.user_id).with_for_update()).one()
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        user.plus_until = max(user.plus_until or now, now) + timedelta(days=PLUS_DAYS[payment.plan])
        notify(db, user.id, "Welcome to Fixora Plus", f"Your membership runs until {user.plus_until:%d %b %Y}.", "/(tabs)/plus")
        return True

    if payment.purpose == "tip":
        values, conditions = {"tip": payment.amount}, (Booking.status == "completed", Booking.tip == 0)
    else:
        paid_by = "wallet" if payment.provider == "wallet" else "online"
        values = {"payment_status": "paid", "payment_method": paid_by}
        conditions = (Booking.status != CANCELLED, Booking.payment_status == "due")
    done = db.execute(
        update(Booking)
        .where(Booking.id == payment.booking_id, *conditions)
        .values(**values)
        .execution_options(synchronize_session=False)
    )
    if done.rowcount != 1:
        return False
    booking = db.get(Booking, payment.booking_id, populate_existing=True)
    if payment.purpose == "tip":
        notify(db, booking.partner_id, f"You got a ₹{payment.amount} tip", f"From your customer for {booking.code}.", "/partner/earnings")
    else:
        notify(db, booking.user_id, f"₹{payment.amount:,} paid", f"Payment received for {booking.code}.", f"/track?code={booking.code}")
    return True


# --- Returning money ----------------------------------------------------------


def refund_booking(db: Session, booking_id: int) -> Payment | None:
    """Part of cancelling a booking. The caller commits, then calls send_refund with the result."""
    was_paid = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.payment_status == "paid")
        .values(payment_status="refunded")
        .execution_options(synchronize_session=False)
    )
    if was_paid.rowcount != 1:
        return None
    payment = db.scalars(
        select(Payment).where(Payment.booking_id == booking_id, Payment.purpose == "booking", Payment.status == "paid")
    ).one()
    if payment.provider == "wallet":
        wallet.credit(db, payment.user_id, payment.amount, "Refund for a cancelled booking")
        payment.status = "refunded"
    else:
        payment.status = "refund_due"
    where = "It's in your Fixora wallet." if payment.provider == "wallet" else "It goes back the way you paid, usually in 5 to 7 days."
    notify(db, payment.user_id, f"₹{payment.amount:,} refund", where, "/wallet" if payment.provider == "wallet" else "")
    return payment


def send_refund(db: Session, payment: Payment | None) -> None:
    """If this fails the payment stays `refund_due`, and an admin can try again."""
    if not payment or payment.status != "refund_due":
        return
    if payment.provider == "razorpay":
        path = f"/payments/{payment.provider_payment}"
        try:
            if not _razorpay("GET", path).get("amount_refunded"):  # an earlier try may have worked
                _razorpay("POST", f"{path}/refund", {"amount": payment.amount * 100})
        except HTTPException:
            log.error("Refund %s still has to be made", payment.ref)
            return
    payment.status = "refunded"
    db.commit()
