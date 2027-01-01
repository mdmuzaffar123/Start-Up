"""The older admin page, and the actions it shares with the admin website: approving, paying, answering and refunds."""
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.access import OWNER, allow
from app.api.deps import get_db
from app.models.booking import Booking
from app.models.message import Ticket
from app.models.partner import Helper, Partner, PartnerBank, Settlement
from app.models.payment import Payment
from app.models.user import User
from app.schemas.admin import AdminBooking, AdminHelper, AdminOut, AdminPartner, AdminRefund, AdminTicket, PaidIn, ReplyIn, SupportOut
from app.services.audit import record
from app.services.bookings import free_worker
from app.services.notify import notify
from app.services.partners import owed_to_fixora
from app.services.payments import send_refund


page = APIRouter()
router = APIRouter(prefix="/admin/api", tags=["admin"])


@page.get("/admin", include_in_schema=False)
def admin_page():
    return FileResponse(
        Path(__file__).resolve().parents[2] / "static" / "admin.html",
        headers={"X-Frame-Options": "DENY", "Cache-Control": "no-store"},
    )


def pay_to(bank: PartnerBank) -> str:
    """Where to send a worker's money, for a person to read."""
    account = f"{bank.account_name}, account {bank.account_number}, IFSC {bank.ifsc}" if bank.account_number else ""
    return " · ".join(filter(None, [bank.upi and f"UPI {bank.upi}", account, bank.pan and f"PAN {bank.pan}"]))


def _partner(p: Partner, owed: dict[int, int], banks: dict[int, PartnerBank]) -> AdminPartner:
    out = AdminPartner.model_validate(p)
    out.owed = owed.get(p.user_id, 0)
    if bank := banks.get(p.user_id):
        out.pay_to = pay_to(bank)
    return out


@router.get("", response_model=AdminOut, dependencies=[Depends(allow(OWNER))])
def overview(db: Session = Depends(get_db)):
    def count(model, *where):
        return db.scalar(select(func.count()).select_from(model).where(*where))

    owed = owed_to_fixora(db)
    waiting_for_money = [who for who, amount in owed.items() if amount < 0]
    banks = {b.partner_id: b for b in db.scalars(select(PartnerBank).where(PartnerBank.partner_id.in_(waiting_for_money)))}
    return AdminOut(
        customers=count(User),
        bookings_total=count(Booking),
        completed=count(Booking, Booking.status == "completed"),
        revenue=db.scalar(
            select(func.coalesce(func.sum(Booking.total), 0)).where(Booking.status == "completed", Booking.payment_status != "due")
        ),
        partners=[_partner(p, owed, banks) for p in db.scalars(select(Partner).order_by(Partner.consented_at.desc()).limit(200))],
        bookings=[AdminBooking.model_validate(b) for b in db.scalars(select(Booking).order_by(Booking.id.desc()).limit(100))],
        **dict(support(db)),
    )


@router.get("/support", response_model=SupportOut, dependencies=[Depends(allow("support"))])
def support(db: Session = Depends(get_db)):
    tickets = db.execute(
        select(Ticket, User.phone, User.login_email, User.name, Partner.user_id).join(User, User.id == Ticket.user_id).outerjoin(Partner, Partner.user_id == User.id)
        .order_by(Ticket.status.desc(), Ticket.id.desc()).limit(100)
    )
    return SupportOut(
        helpers=[
            AdminHelper(id=h.id, name=h.name, phone=h.phone, works_with=name, partner_id=h.partner_id)
            for h, name in db.execute(select(Helper, Partner.name).join(Partner).where(Helper.status == "pending").order_by(Helper.id))
        ],
        tickets=[
            AdminTicket(id=t.id, topic=t.topic, message=t.message, booking_code=t.booking_code, status=t.status,
                        reply=t.reply, phone=phone or email or "", name=name,
                        user_id=t.user_id, from_worker=worker is not None, created_at=t.created_at)
            for t, phone, email, name, worker in tickets
        ],
        refunds=[AdminRefund.model_validate(p) for p in db.scalars(select(Payment).where(Payment.status == "refund_due"))],
    )


@router.post("/partners/{user_id}/paid", status_code=status.HTTP_204_NO_CONTENT)
def paid_partner(user_id: int, body: PaidIn, admin: User = Depends(allow("money")), db: Session = Depends(get_db)):
    """Record money sent to a worker. This doesn't send any."""
    we_owe = -owed_to_fixora(db, user_id).get(user_id, 0)
    if body.amount > we_owe:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"We only owe them ₹{max(0, we_owe):,}")
    db.add(Settlement(partner_id=user_id, amount=-body.amount, note=body.reference))
    record(db, admin, f"Paid ₹{body.amount:,} to {db.get(Partner, user_id).name} ({body.reference})", f"/workers/{user_id}")
    notify(db, user_id, f"₹{body.amount:,} sent to you", f"Reference: {body.reference}", "/partner/earnings")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This reference is already recorded for them")


@router.post("/partners/{user_id}/{decision}", response_model=AdminPartner)
def review_partner(user_id: int, decision: str, admin: User = Depends(allow("workers")), db: Session = Depends(get_db)):
    partner = db.get(Partner, user_id)
    if not partner or decision not in ("approve", "reject"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    new = "approved" if decision == "approve" else "rejected"
    if partner.status != new:
        if new == "rejected":
            free_worker(db, user_id)
        record(db, admin, f"{'Approved' if new == 'approved' else 'Blocked' if partner.status == 'approved' else 'Rejected'} worker {partner.name}", f"/workers/{user_id}")
        partner.status = new
        if new == "approved":
            notify(db, user_id, "You're approved", "Go online to see jobs near you.", "/partner")
        else:
            notify(db, user_id, "About your registration", "We couldn't approve your account. Contact support to find out more.", "/support")
        db.commit()
    return partner


@router.post("/helpers/{helper_id}/{decision}", status_code=status.HTTP_204_NO_CONTENT)
def review_helper(helper_id: int, decision: str, admin: User = Depends(allow("workers", "support")), db: Session = Depends(get_db)):
    helper = db.get(Helper, helper_id)
    if not helper or decision not in ("approve", "reject"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    helper.status = "approved" if decision == "approve" else "rejected"
    record(db, admin, f"{helper.status.title()} helper {helper.name}", f"/workers/{helper.partner_id}")
    text = "They can now come to jobs with you." if decision == "approve" else "Please don't bring them to jobs. Contact support to find out more."
    notify(db, helper.partner_id, f"{helper.name}: {'approved' if decision == 'approve' else 'not approved'}", text, "/partner/team")
    db.commit()


@router.post("/tickets/{ticket_id}/reply", status_code=status.HTTP_204_NO_CONTENT)
def reply(ticket_id: int, body: ReplyIn, admin: User = Depends(allow("support")), db: Session = Depends(get_db)):
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    ticket.reply, ticket.status = body.reply, "answered"
    record(db, admin, f"Answered a message about {ticket.topic}", "/support")
    notify(db, ticket.user_id, "Support replied", body.reply[:300], "/support")
    db.commit()


@router.post("/refunds/{ref}/retry", response_model=AdminRefund)
def retry_refund(ref: str, admin: User = Depends(allow("support")), db: Session = Depends(get_db)):
    payment = db.scalars(select(Payment).where(Payment.ref == ref)).first()
    if not payment:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    send_refund(db, payment)
    if payment.status == "refunded":
        record(db, admin, f"Sent a refund of ₹{payment.amount:,}")
        db.commit()
    return payment
