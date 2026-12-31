"""The admin page and its API. Only for the numbers in ADMIN_PHONES, who log in like anyone else."""
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.booking import Booking
from app.models.message import Ticket
from app.models.partner import Partner
from app.models.payment import Payment
from app.models.user import User
from app.schemas.admin import AdminBooking, AdminOut, AdminPartner, AdminRefund, AdminTicket, ReplyIn
from app.services.notify import notify
from app.services.payments import send_refund


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.phone not in settings.admin_phones:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This number isn't an admin")
    return user


page = APIRouter()
router = APIRouter(prefix="/admin/api", tags=["admin"], dependencies=[Depends(require_admin)])


@page.get("/admin", include_in_schema=False)
def admin_page():
    return FileResponse(
        Path(__file__).resolve().parents[2] / "static" / "admin.html",
        headers={"X-Frame-Options": "DENY", "Cache-Control": "no-store"},
    )


@router.get("", response_model=AdminOut)
def overview(db: Session = Depends(get_db)):
    def count(model, *where):
        return db.scalar(select(func.count()).select_from(model).where(*where))

    tickets = db.execute(
        select(Ticket, User.phone, User.login_email, User.name).join(User, User.id == Ticket.user_id)
        .order_by(Ticket.status.desc(), Ticket.id.desc()).limit(100)
    )
    return AdminOut(
        customers=count(User),
        bookings_total=count(Booking),
        completed=count(Booking, Booking.status == "completed"),
        revenue=db.scalar(
            select(func.coalesce(func.sum(Booking.total), 0)).where(Booking.status == "completed", Booking.payment_status != "due")
        ),
        partners=[AdminPartner.model_validate(p) for p in db.scalars(select(Partner).order_by(Partner.consented_at.desc()).limit(200))],
        bookings=[AdminBooking.model_validate(b) for b in db.scalars(select(Booking).order_by(Booking.id.desc()).limit(100))],
        tickets=[
            AdminTicket(id=t.id, topic=t.topic, message=t.message, booking_code=t.booking_code, status=t.status,
                        reply=t.reply, phone=phone or email or "", name=name)
            for t, phone, email, name in tickets
        ],
        refunds=[AdminRefund.model_validate(p) for p in db.scalars(select(Payment).where(Payment.status == "refund_due"))],
    )


@router.post("/partners/{user_id}/{decision}", response_model=AdminPartner)
def review_partner(user_id: int, decision: str, db: Session = Depends(get_db)):
    partner = db.get(Partner, user_id)
    if not partner or decision not in ("approve", "reject"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    new = "approved" if decision == "approve" else "rejected"
    if partner.status != new:
        partner.status = new
        if new == "approved":
            notify(db, user_id, "You're approved", "Go online to see jobs near you.", "/partner")
        else:
            notify(db, user_id, "About your registration", "We couldn't approve your account. Contact support to find out more.", "/support")
        db.commit()
    return partner


@router.post("/tickets/{ticket_id}/reply", status_code=status.HTTP_204_NO_CONTENT)
def reply(ticket_id: int, body: ReplyIn, db: Session = Depends(get_db)):
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    ticket.reply, ticket.status = body.reply, "answered"
    notify(db, ticket.user_id, "Support replied", body.reply[:300], "/support")
    db.commit()


@router.post("/refunds/{ref}/retry", response_model=AdminRefund)
def retry_refund(ref: str, db: Session = Depends(get_db)):
    payment = db.scalars(select(Payment).where(Payment.ref == ref)).first()
    if not payment:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    send_refund(db, payment)
    return payment
