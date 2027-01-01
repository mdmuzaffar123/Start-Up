"""Discount codes: what a customer can use, and the admin website's side of them."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.access import allow, sees_money
from app.api.deps import get_db, get_user_or_none
from app.models.booking import Booking
from app.models.catalog import Category
from app.models.coupon import Coupon
from app.models.user import User
from app.schemas.coupon import AdminCoupon, CouponIn, CouponOut, NewCouponIn
from app.services import coupons
from app.services.audit import record

router = APIRouter(prefix="/coupons", tags=["coupons"])
admin_router = APIRouter(prefix="/admin/api/offers", tags=["admin"], dependencies=[Depends(allow("app"))])

TERMS = ("code", "percent", "max_off", "amount", "min_spend", "category_slug")


def _out(coupon: Coupon, labels: dict[str, str]) -> dict:
    return {f: getattr(coupon, f) for f in TERMS} | {"title": coupons.title(coupon, labels), "detail": coupons.detail(coupon)}


def _labels(db: Session) -> dict[str, str]:
    return dict(db.execute(select(Category.slug, Category.label)).all())


@router.get("", response_model=list[CouponOut])
def list_mine(user: User | None = Depends(get_user_or_none), db: Session = Depends(get_db)):
    """The offers this customer can use now. Works logged out too."""
    labels = _labels(db)
    return [_out(c, labels) for c in coupons.usable(db, user)]


@router.get("/{code}", response_model=CouponOut)
def check(code: str, user: User | None = Depends(get_user_or_none), db: Session = Depends(get_db)):
    """A code the customer typed, or the reason it doesn't work."""
    return _out(coupons.find(db, code, user), _labels(db))


# --- Admin website


@admin_router.get("", response_model=list[AdminCoupon])
def everything(money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    labels, used = _labels(db), coupons.uses(db)
    done = {
        code: dict(jobs=jobs, given=given, sales=sales, income=income)
        for code, jobs, given, sales, income in db.execute(
            select(Booking.coupon, func.count(), func.sum(Booking.coupon_discount), func.sum(Booking.total), func.sum(Booking.total - Booking.tax - Booking.payout))
            .where(Booking.coupon.is_not(None), Booking.status == "completed").group_by(Booking.coupon)
        )
    }
    more = ("first_booking", "per_customer", "total_uses", "starts_on", "ends_on", "listed")
    return [
        _out(c, labels) | {f: getattr(c, f) for f in more}
        | {"state": coupons.state(c, used.get(c.code, 0)), "uses": used.get(c.code, 0)} | done.get(c.code, {}) | ({} if money else dict.fromkeys(("given", "sales", "income")))
        for c in db.scalars(select(Coupon).order_by(Coupon.created_at.desc(), Coupon.code))
    ]


def _find(db: Session, code: str) -> Coupon:
    if not (coupon := db.get(Coupon, code)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Offer not found")
    return coupon


def _check_category(db: Session, slug: str | None) -> None:
    if slug and not db.get(Category, slug):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Category not found")


@admin_router.post("", status_code=status.HTTP_201_CREATED)
def add(body: NewCouponIn, admin: User = Depends(allow("app")), db: Session = Depends(get_db)) -> dict[str, str]:
    _check_category(db, body.category_slug)
    taken = HTTPException(status.HTTP_409_CONFLICT, f"There is already an offer with the code {body.code}")
    # A code from an old booking would start with that booking's uses.
    if db.get(Coupon, body.code) or db.scalars(select(Booking.id).where(Booking.coupon == body.code).limit(1)).first():
        raise taken
    coupon = Coupon(**body.model_dump())
    db.add(coupon)
    record(db, admin, f"Added the offer {coupon.code}: {coupons.title(coupon, _labels(db))}", f"/offers/{coupon.code}")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise taken
    return {"id": coupon.code}


@admin_router.post("/{code}", status_code=status.HTTP_204_NO_CONTENT)
def edit(code: str, body: CouponIn, admin: User = Depends(allow("app")), db: Session = Depends(get_db)):
    """Bookings already made keep their discount."""
    coupon = _find(db, code)
    if body.category_slug != coupon.category_slug:
        _check_category(db, body.category_slug)
    names = {"percent": "discount", "amount": "discount", "max_off": "most it takes off", "category_slug": "category", "min_spend": "smallest order",
             "first_booking": "who can use it", "per_customer": "times for each customer", "total_uses": "times in all", "starts_on": "first day",
             "ends_on": "last day", "listed": "shown in the cart"}
    changed = []
    for field, value in body.model_dump().items():
        if getattr(coupon, field) != value:
            setattr(coupon, field, value)
            changed.append(names[field])
    if changed:
        record(db, admin, f"Changed the offer {code}: {', '.join(dict.fromkeys(changed))}", f"/offers/{code}")
        db.commit()


@admin_router.post("/{code}/{action}", status_code=status.HTTP_204_NO_CONTENT)
def pause(code: str, action: str, admin: User = Depends(allow("app")), db: Session = Depends(get_db)):
    if action not in ("pause", "resume"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    coupon = _find(db, code)
    if coupon.paused != (action == "pause"):
        coupon.paused = action == "pause"
        record(db, admin, f"Turned the offer {code} {'off' if coupon.paused else 'on'}", f"/offers/{code}")
        db.commit()
