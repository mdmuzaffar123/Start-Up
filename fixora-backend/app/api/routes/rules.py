"""The fees and percentages everything is worked out with. Only the owner can change them."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.api.access import OWNER, allow
from app.api.deps import get_db
from app.models.booking import Booking
from app.models.user import User
from app.schemas.rules import AppRules, RecentJobs, SettingsIn, SettingsOut
from app.services.audit import record
from app.services.payments import plus_plans
from app.services.pricing import rules

router = APIRouter(prefix="/rules", tags=["rules"])
admin_router = APIRouter(prefix="/admin/api/settings", tags=["admin"])

# How each one is written in the log of changes.
NAMES = {
    "visit_fee": ("visit fee", "₹{:,}"), "gst_percent": ("GST", "{}%"), "platform_fee_percent": ("Fixora's share", "{}%"),
    "plus_percent": ("Plus discount", "{}%"), "plus_max": ("most the Plus discount takes off", "₹{:,}"),
    "plus_price_3m": ("price of Plus for 3 months", "₹{:,}"), "plus_price_12m": ("price of Plus for 12 months", "₹{:,}"),
    "referral_reward": ("referral reward", "₹{:,}"), "online_cashback": ("cashback for paying online", "₹{:,}"),
    "company_name": ("name on invoices", "“{}”"), "company_address": ("address on invoices", "“{}”"), "company_gstin": ("GST number", "“{}”"),
}


@router.get("", response_model=AppRules)
def for_the_app(db: Session = Depends(get_db)):
    now = rules(db)
    return {f: getattr(now, f) for f in AppRules.model_fields if f != "plus_plans"} | {"plus_plans": plus_plans(now)}


@admin_router.get("", response_model=SettingsOut, dependencies=[Depends(allow(OWNER))])
def show(db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=30)
    jobs, item_total, paid_fee = db.execute(
        select(func.count(), func.coalesce(func.sum(Booking.item_total), 0), func.coalesce(func.sum(case((Booking.discount == Booking.coupon_discount, 1), else_=0)), 0))
        .where(Booking.status == "completed", Booking.completed_at >= since)
    ).one()
    return SettingsOut(rules=SettingsIn.model_validate(rules(db)), recent=RecentJobs(jobs=jobs, item_total=item_total, with_visit_fee=paid_fee))


@admin_router.post("", status_code=status.HTTP_204_NO_CONTENT)
def change(body: SettingsIn, admin: User = Depends(allow(OWNER)), db: Session = Depends(get_db)):
    """For bookings made from now on. Earlier ones keep their price and the worker's pay."""
    now = rules(db)
    for field, new in body.model_dump().items():
        old = getattr(now, field)
        if old != new:
            name, show_as = NAMES[field]
            record(db, admin, f"Changed the {name} from {show_as.format(old)} to {show_as.format(new)}".replace("the Fixora's", "Fixora's").replace("“”", "nothing"), "/settings")
            setattr(now, field, new)
    db.commit()
