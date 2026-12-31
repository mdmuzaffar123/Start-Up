"""A person's own data: a copy of it, and deleting their account."""
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.models.address import Address
from app.models.admin import Visit
from app.models.booking import CANCELLED, Booking
from app.models.message import Notification, Ticket
from app.models.partner import Helper, Partner, PartnerBank, Settlement
from app.models.payment import Payment, WalletEntry
from app.models.user import OtpCode, User
from app.services import wallet


def everything_about(db: Session, user: User) -> dict:
    def rows(model, *fields: str) -> list[dict]:
        return [{f: getattr(r, f) for f in fields} for r in db.scalars(select(model).where(model.user_id == user.id).order_by(model.id))]

    def work() -> dict:
        partner = db.get(Partner, user.id)
        if not partner:
            return {}

        def own(model, *fields: str) -> list[dict]:
            return [{f: getattr(r, f) for f in fields} for r in db.scalars(select(model).where(model.partner_id == user.id))]

        return {"work_with_fixora": {f: getattr(partner, f) for f in ("name", "phone", "trades", "experience_years", "pincode", "aadhaar_last4", "status", "travel_km", "training_done", "consented_at")} | {
            "bank": own(PartnerBank, "account_name", "account_number", "ifsc", "upi", "pan", "gstin"),
            "helpers": own(Helper, "name", "phone", "status"),
            "settlements": own(Settlement, "amount", "note", "created_at"),
        }}

    return {
        "profile": {f: getattr(user, f) for f in ("name", "phone", "login_email", "email", "created_at", "wallet", "plus_until", "referral_code", "offers_off")},
        "addresses": rows(Address, "label", "line", "area", "pincode", "lat", "lng"),
        "bookings": [
            {f: getattr(b, f) for f in ("code", "status", "date", "time", "contact_name", "phone", "address", "total", "payment_status", "tip", "rating", "review", "created_at")}
            | {"services": [f"{i.qty} x {i.name}" for i in b.items]}
            for b in db.scalars(select(Booking).where(Booking.user_id == user.id).order_by(Booking.id))
        ],
        "payments": rows(Payment, "purpose", "amount", "status", "provider", "created_at"),
        "wallet_history": rows(WalletEntry, "amount", "label", "created_at"),
        "support_requests": rows(Ticket, "topic", "message", "reply", "created_at"),
        "notifications": rows(Notification, "title", "body", "created_at"),
        "days_app_was_opened": db.scalars(select(Visit.day).where(Visit.user_id == user.id).distinct().order_by(Visit.day)).all(),
    } | work()


def delete_account(db: Session, user: User) -> None:
    """Remove who they are. Bookings and payments stay without a name, because tax records must."""
    if db.get(Partner, user.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "You work with Fixora, so please ask our team to close your account. They'll settle your earnings first.")
    live = select(Booking.id).where(Booking.user_id == user.id, Booking.status.not_in(["completed", CANCELLED]))
    if db.scalars(live).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "You have a booking coming up. Cancel it, or wait until it's finished, then delete your account.")
    if db.scalars(select(Payment.id).where(Payment.user_id == user.id, Payment.status == "refund_due")).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "A refund is still on its way to you. Please try again once it has arrived.")

    if user.wallet:
        wallet.debit(db, user.id, user.wallet, "Account deleted")
    for model in (Address, Notification, Ticket):
        db.execute(delete(model).where(model.user_id == user.id))
    db.execute(delete(OtpCode).where(OtpCode.sent_to.in_([c for c in (user.phone, user.login_email) if c])))
    db.execute(update(Booking).where(Booking.user_id == user.id).values(contact_name="Deleted", phone="", address="", lat=None, lng=None, review=""))
    db.execute(update(Visit).where(Visit.user_id == user.id).values(user_id=None))
    user.phone = user.login_email = user.referral_code = user.plus_until = None
    user.name = user.email = ""
    user.deleted_at = datetime.now(timezone.utc)
    db.commit()
