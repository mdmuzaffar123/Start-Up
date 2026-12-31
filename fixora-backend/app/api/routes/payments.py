"""Paying online or from the wallet."""
import hashlib
import hmac
import json

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.booking import CANCELLED, Booking
from app.models.payment import Payment
from app.models.user import User
from app.schemas.payment import PaymentIn, PaymentOut
from app.services import payments, wallet

router = APIRouter(prefix="/payments", tags=["payments"])


def _bad(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def _draft(body: PaymentIn, user: User, booking: Booking | None) -> Payment:
    """Check the request and work out the amount. Prices never come from the app."""
    if body.purpose == "plus":
        if not body.plan:
            raise _bad("Please choose a plan")
        return payments.new_payment(user, "plus", payments.PLUS_PLANS[body.plan][1], plan=body.plan)
    if body.purpose == "topup":
        if body.method == "wallet" or not body.amount:
            raise _bad("Please enter an amount to add")
        if user.wallet + body.amount > wallet.MAX_BALANCE:
            raise _bad(f"Your wallet can hold up to ₹{wallet.MAX_BALANCE:,}")
        return payments.new_payment(user, "topup", body.amount)
    if not booking:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    if body.purpose == "tip":
        if not body.amount or body.amount > 500:
            raise _bad("Tips can be ₹10 to ₹500")
        if booking.status != "completed" or not booking.partner_id or booking.tip:
            raise _conflict("You can add one tip, once the job is complete")
        return payments.new_payment(user, "tip", body.amount, booking.id)
    if booking.status == CANCELLED or booking.payment_status != "due":
        raise _conflict("There is nothing to pay for this booking")
    return payments.new_payment(user, "booking", booking.total, booking.id)


@router.post("", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def create_payment(
    body: PaymentIn, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    booking = None
    if body.booking_code:
        booking = db.scalars(select(Booking).where(Booking.code == body.booking_code, Booking.user_id == user.id)).first()
    payment = _draft(body, user, booking)
    code = booking.code if booking else None
    if body.method == "wallet":
        return payments.pay_from_wallet(db, payment, code)
    base_url = settings.PUBLIC_URL or settings.RENDER_EXTERNAL_URL or str(request.base_url)
    return payments.start_online(db, user, payment, code, base_url.rstrip("/"))


@router.post("/{ref}/check", response_model=PaymentOut)
def check_payment(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The app calls this while the customer is on the payment page."""
    payment = db.scalars(select(Payment).where(Payment.ref == ref, Payment.user_id == user.id)).first()
    if not payment:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found")
    return payments.check(db, payment)


@router.post("/razorpay-webhook", include_in_schema=False)
async def razorpay_webhook(request: Request):
    """Razorpay tells us about a payment, in case the customer closed the app before we could check."""
    raw = await request.body()
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    expected = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    if not secret or not hmac.compare_digest(expected.encode(), request.headers.get("x-razorpay-signature", "").encode()):
        raise _bad("Bad signature")
    link = json.loads(raw).get("payload", {}).get("payment_link", {}).get("entity", {}).get("id")
    if link:
        await run_in_threadpool(_check_link, link)
    return {"ok": True}


def _check_link(link: str) -> None:
    with SessionLocal() as db:
        if payment := db.scalars(select(Payment).where(Payment.provider_link == link)).first():
            payments.check(db, payment)


def _page(title: str, body: str) -> HTMLResponse:
    return HTMLResponse(f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>body{{font-family:system-ui,sans-serif;background:#f4f6f2;color:#121614;margin:0;display:grid;place-items:center;min-height:100vh}}
main{{background:#fff;border-radius:16px;padding:28px;max-width:340px;margin:16px;text-align:center}}
button{{width:100%;padding:14px;border:0;border-radius:10px;background:#0b7a6b;color:#fff;font-size:16px;font-weight:600;cursor:pointer}}
b.test{{background:#fff3d6;color:#6b4a00;border-radius:6px;padding:4px 8px;font-size:13px}}</style>
<main>{body}</main></html>""")


@router.get("/done", response_class=HTMLResponse, include_in_schema=False)
def done():
    return _page("Fixora", "<h1>Thank you</h1><p>You can close this page and go back to the Fixora app. It will show whether the payment went through.</p>")


if settings.ENV == "dev":

    def _demo_payment(ref: str, db: Session = Depends(get_db)) -> Payment:
        payment = db.scalars(select(Payment).where(Payment.ref == ref, Payment.provider == "demo")).first()
        if not payment:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found")
        return payment

    @router.get("/demo/{ref}", response_class=HTMLResponse, include_in_schema=False)
    def demo_page(payment: Payment = Depends(_demo_payment)):
        """DEV ONLY: stands in for Razorpay's page until there are keys."""
        if payment.status != "created":
            return done()
        return _page("Test payment", f"""<b class="test">TEST: no real money</b><h1>₹{payment.amount:,}</h1>
<p>Pretend to pay Fixora.</p><form method="post"><button>Pay ₹{payment.amount:,}</button></form>""")

    @router.post("/demo/{ref}", response_class=HTMLResponse, include_in_schema=False)
    def demo_pay(payment: Payment = Depends(_demo_payment), db: Session = Depends(get_db)):
        payments.settle(db, payment, "demo")
        return done()
