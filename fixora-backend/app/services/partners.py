"""What we know about a professional, and the money between them and Fixora."""
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.partner import Helper, Partner, PartnerBank, Settlement
from app.schemas.partner import BankOut, HelperOut, PartnerOut


def profile(db: Session, partner: Partner) -> PartnerOut:
    out = PartnerOut.model_validate(partner)
    if bank := db.get(PartnerBank, partner.user_id):
        out.bank = BankOut(
            account_name=bank.account_name, account_last4=bank.account_number[-4:], ifsc=bank.ifsc, upi=bank.upi,
            pan_last4=bank.pan[-4:], gstin=bank.gstin,
        )
    out.helpers = [
        HelperOut.model_validate(h) for h in db.scalars(select(Helper).where(Helper.partner_id == partner.user_id).order_by(Helper.id))
    ]
    return out


def owed_to_fixora(db: Session, partner_id: int | None = None) -> dict[int, int]:
    """Money a worker took by hand, less what they earned, less what was settled. Below zero, Fixora owes them.

    For one worker, or everyone who has worked.
    """
    jobs = select(
        Booking.partner_id,
        func.sum(case((Booking.payment_status == "collected", Booking.total), else_=0) - Booking.payout - Booking.tip),
    ).where(Booking.status == "completed", Booking.partner_id.is_not(None)).group_by(Booking.partner_id)
    settled = select(Settlement.partner_id, func.sum(Settlement.amount)).group_by(Settlement.partner_id)
    if partner_id is not None:
        jobs, settled = jobs.where(Booking.partner_id == partner_id), settled.where(Settlement.partner_id == partner_id)
    owed = {who: int(amount) for who, amount in db.execute(jobs)}
    for who, amount in db.execute(settled):
        owed[who] = owed.get(who, 0) - int(amount)
    return owed
