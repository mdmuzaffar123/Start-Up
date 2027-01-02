"""The admin website's data (fixora-admin). Approving, paying, answering and refunds are in admin.py."""
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import ColumnElement, case, func, or_, select
from sqlalchemy.orm import Session

from app.api.access import OWNER, allow, areas_of, my_areas, sees_money
from app.api.deps import get_db
from app.api.routes.admin import pay_to
from app.models.address import Address
from app.models.admin import AdminLog, Staff, Visit
from app.models.booking import CANCELLED, CHANGEABLE, Booking
from app.models.catalog import Service
from app.models.message import Ticket
from app.models.partner import Helper, Partner, PartnerBank, Settlement
from app.models.payment import Payment, WalletEntry
from app.models.user import User
from app.schemas.crm import (
    AssignIn, BookingDetail, BookingRow, CustomerDetail, CustomerRow, DashboardOut, HelperRow, LogRow, MoveIn, NowOut, Page,
    PaymentRow, ReviewRow, SettlementRow, TicketRow, WalletRow, WorkerChoice, WorkerDetail, WorkerRow,
)
from app.services import bookings, stats
from app.services.audit import record
from app.services.geo import distance_km
from app.services.jobs import busy_at
from app.services.partners import owed_to_fixora
from app.services.slots import IST, open_slots

def _area(name: str) -> APIRouter:
    return APIRouter(prefix="/admin/api", tags=["admin"], dependencies=[Depends(allow(name))])


everyone = APIRouter(prefix="/admin/api", tags=["admin"])
money_routes, booking_routes, customer_routes, worker_routes, owner_routes = (_area(a) for a in ("money", "bookings", "customers", "workers", OWNER))

PAGE = 25
MAX_DAYS = 800


def _not_found(what: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, f"{what} not found")


def _matches(q: str, *columns) -> ColumnElement[bool]:
    """Any column containing the text, whatever the case. % and _ are just characters."""
    text = q.strip()
    found = [c.icontains(text, autoescape=True) for c in columns]
    digits = "".join(ch for ch in text if ch.isdigit())
    if len(digits) >= 4 and digits != text:  # a number typed with spaces or 0 in front
        found += [c.contains(digits.lstrip("0")[-10:]) for c in columns]
    return or_(*found)


# --- Dashboard


def chosen_dates(start: date, end: date) -> tuple[date, date]:
    if start > end or end > datetime.now(IST).date() or (end - start).days > MAX_DAYS or start.year < 2020:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Please choose other dates")
    return start, end


@money_routes.get("/dashboard", response_model=DashboardOut)
def dashboard(dates: tuple[date, date] = Depends(chosen_dates), db: Session = Depends(get_db)):
    return stats.dashboard(db, *dates)


@everyone.get("/now", response_model=NowOut)
def now(areas: set[str] = Depends(my_areas), db: Session = Depends(get_db)):
    return stats.right_now(db, areas)


@owner_routes.get("/log", response_model=Page[LogRow])
def log(who: int | None = None, page: int = Query(1, ge=1), db: Session = Depends(get_db)):
    """Everyone's changes, or one person's."""
    where = [] if who is None else [AdminLog.admin_id == who]
    rows = db.execute(
        select(AdminLog, func.coalesce(Staff.name, User.name), func.coalesce(User.phone, User.login_email)).join(User, User.id == AdminLog.admin_id).outerjoin(Staff, Staff.phone == User.phone)
        .where(*where).order_by(AdminLog.id.desc()).limit(PAGE).offset((page - 1) * PAGE)
    )
    return Page(
        total=db.scalar(select(func.count()).select_from(AdminLog).where(*where)),
        rows=[LogRow(id=r.id, admin=name or contact or "Admin", action=r.action, link=r.link, created_at=r.created_at) for r, name, contact in rows],
    )


# --- Bookings


def _row(b: Booking) -> BookingRow:
    return BookingRow(
        code=b.code, status=b.status, date=b.date, time=b.time, contact_name=b.contact_name, area=b.area,
        service=b.items[0].name if b.items else "", more=max(0, len(b.items) - 1), worker=b.pro_name,
        total=b.total, payment_status=b.payment_status, rating=b.rating,
    )


def _rows(db: Session, *where, limit: int = 50) -> list[BookingRow]:
    return [_row(b) for b in db.scalars(select(Booking).where(*where).order_by(Booking.id.desc()).limit(limit))]


BOOKING_FILTERS = {
    "all": lambda: [],
    "no_worker": lambda: [Booking.status == "confirmed", Booking.date >= datetime.now(IST).date()],
    "active": lambda: [Booking.status.in_(["assigned", "on_the_way", "in_progress"])],
    "completed": lambda: [Booking.status == "completed"],
    "unpaid": lambda: [Booking.status == "completed", Booking.payment_status == "due"],
    "cancelled": lambda: [Booking.status == CANCELLED],
}


@booking_routes.get("/bookings", response_model=Page[BookingRow])
def list_bookings(q: str = Query("", max_length=80), show: str = "all", page: int = Query(1, ge=1), db: Session = Depends(get_db)):
    where = BOOKING_FILTERS.get(show, BOOKING_FILTERS["all"])()
    if q.strip():
        where.append(_matches(q, Booking.code, Booking.contact_name, Booking.phone, Booking.area))
    # Work still to do: soonest first. Everything else: newest first.
    order = (Booking.date, Booking.time, Booking.id) if show in ("no_worker", "active") else (Booking.id.desc(),)
    found = db.scalars(select(Booking).where(*where).order_by(*order).limit(PAGE).offset((page - 1) * PAGE))
    return Page(total=db.scalar(select(func.count()).select_from(Booking).where(*where)), rows=[_row(b) for b in found])


def get_booking(code: str, db: Session = Depends(get_db)) -> Booking:
    booking = db.scalars(select(Booking).where(Booking.code == code)).first()
    if not booking:
        raise _not_found("Booking")
    return booking


def _detail(db: Session, b: Booking, money: bool) -> BookingDetail:
    fields = ("code", "status", "history", "created_at", "date", "time", "items", "contact_name", "phone", "address", "lat", "lng", "payment_method",
              "payment_status", "coupon", "item_total", "visit_fee", "tax", "total", "tip", "rating", "review_tags", "review", "customer_rating")
    return BookingDetail(
        **{f: getattr(b, f) for f in fields},
        customer_id=b.user_id, worker_id=b.partner_id, worker=b.pro_name, worker_phone=b.partner.phone if b.partner else None,
        discount=b.discount + b.method_discount, payout=b.payout if money else None, income=b.total - b.tax - b.payout if money else None,
        payments=[PaymentRow.model_validate(p) for p in db.scalars(select(Payment).where(Payment.booking_id == b.id, Payment.status.not_in(["created", "expired"])).order_by(Payment.id))],
        tickets=[TicketRow.model_validate(t) for t in db.scalars(select(Ticket).where(Ticket.booking_code == b.code).order_by(Ticket.id.desc()))],
        slots=open_slots() if b.status in CHANGEABLE else {},
    )


@booking_routes.get("/bookings/{code}", response_model=BookingDetail)
def one_booking(booking: Booking = Depends(get_booking), money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    return _detail(db, booking, money)


@booking_routes.get("/bookings/{code}/workers", response_model=list[WorkerChoice])
def who_can_do_it(booking: Booking = Depends(get_booking), db: Session = Depends(get_db)):
    """Approved workers with every skill this booking needs: free ones first, then nearest and best rated."""
    needed = set(db.scalars(select(Service.category_slug).where(Service.id.in_([i.service_id for i in booking.items]))))
    busy = busy_at(db, booking.date, booking.time)
    done = _work(db)
    found = []
    for p in db.scalars(select(Partner).where(Partner.status == "approved", Partner.user_id != (booking.partner_id or 0))):
        if not needed <= set(p.trades):
            continue
        jobs, _, rating = done.get(p.user_id, (0, 0, None))
        known = p.lat is not None and booking.lat is not None
        found.append(WorkerChoice(
            user_id=p.user_id, name=p.name, online=p.online, rating=rating, jobs=jobs, busy=p.user_id in busy,
            km=round(distance_km(p.lat, p.lng, booking.lat, booking.lng)) if known else None,
        ))
    return sorted(found, key=lambda w: (w.busy, not w.online, w.km if w.km is not None else 999, -(w.rating or 0), -w.jobs))[:50]


@booking_routes.post("/bookings/{code}/assign", response_model=BookingDetail)
def assign(body: AssignIn, booking: Booking = Depends(get_booking), admin: User = Depends(allow("bookings")), money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    partner = db.get(Partner, body.partner_id)
    if not partner:
        raise _not_found("Worker")
    bookings.assign(db, booking, partner, lambda: record(db, admin, f"Gave {booking.code} to {partner.name}", f"/bookings/{booking.code}"))
    return _detail(db, booking, money)


@booking_routes.post("/bookings/{code}/move", response_model=BookingDetail)
def move(body: MoveIn, booking: Booking = Depends(get_booking), admin: User = Depends(allow("bookings")), money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    bookings.reschedule(db, booking, body.date, body.time, lambda: record(db, admin, f"Moved {booking.code} to {body.date:%d %b} at {body.time}", f"/bookings/{booking.code}"))
    return _detail(db, booking, money)


@booking_routes.post("/bookings/{code}/cancel", response_model=BookingDetail)
def cancel(booking: Booking = Depends(get_booking), admin: User = Depends(allow("bookings")), money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    bookings.cancel(db, booking, lambda: record(db, admin, f"Cancelled {booking.code}", f"/bookings/{booking.code}"))
    return _detail(db, booking, money)


# --- Customers

SORTS = {"newest": "joined", "spent": "spent", "bookings": "bookings"}


def _customers():
    """Everyone except workers who never booked anything, with what they booked and spent."""
    totals = (
        select(
            Booking.user_id, func.sum(case((Booking.status != CANCELLED, 1), else_=0)).label("bookings"),
            func.sum(case((Booking.status == "completed", Booking.total), else_=0)).label("spent"),
            func.max(case((Booking.status == "completed", Booking.date))).label("last_visit"),
        ).group_by(Booking.user_id).subquery()
    )
    n, spent = func.coalesce(totals.c.bookings, 0), func.coalesce(totals.c.spent, 0)
    q = select(User, n, spent, totals.c.last_visit).outerjoin(totals, totals.c.user_id == User.id)
    q = q.where(User.deleted_at.is_(None), or_(User.id.not_in(select(Partner.user_id)), totals.c.user_id.is_not(None)))
    return q, {"joined": User.created_at, "bookings": n, "spent": spent}


def _customer(user: User, n: int, spent: int, last: date | None) -> dict:
    return dict(
        id=user.id, name=user.name, phone=user.phone or "", email=user.login_email or user.email, joined=user.created_at,
        bookings=n, spent=spent, last_visit=last, is_plus=user.is_plus, blocked=user.blocked_at is not None,
    )


@customer_routes.get("/customers", response_model=Page[CustomerRow])
def list_customers(q: str = Query("", max_length=80), sort: str = "newest", page: int = Query(1, ge=1), db: Session = Depends(get_db)):
    query, columns = _customers()
    if q.strip():
        query = query.where(_matches(q, User.name, User.phone, User.login_email, User.email))
    order = columns[SORTS.get(sort, "joined")]
    rows = db.execute(query.order_by(order.desc(), User.id.desc()).limit(PAGE).offset((page - 1) * PAGE))
    return Page(total=db.scalar(select(func.count()).select_from(query.order_by(None).subquery())), rows=[CustomerRow(**_customer(*r)) for r in rows])


def get_customer(user_id: int, db: Session = Depends(get_db)) -> User:
    user = db.get(User, user_id)
    if not user or user.deleted_at:
        raise _not_found("Customer")
    return user


def _customer_detail(db: Session, user: User) -> CustomerDetail:
    mine = Booking.user_id == user.id
    done = (mine, Booking.status == "completed")
    n = db.scalar(select(func.count()).select_from(Booking).where(mine, Booking.status != CANCELLED))
    spent, last, rating = db.execute(select(func.coalesce(func.sum(Booking.total), 0), func.max(Booking.date), func.avg(Booking.customer_rating)).where(*done)).one()
    return CustomerDetail(
        **_customer(user, n, spent, last), wallet=user.wallet, plus_until=user.plus_until, rating=rating and round(float(rating), 1),
        invited=db.scalar(select(func.count()).select_from(User).where(User.referred_by == user.id)),
        last_opened=db.scalar(select(func.max(Visit.day)).where(Visit.user_id == user.id)),
        addresses=[f"{a.label}: {a.line}, {a.area} {a.pincode}" for a in db.scalars(select(Address).where(Address.user_id == user.id).order_by(Address.id))],
        jobs=_rows(db, mine),
        wallet_history=[WalletRow.model_validate(w) for w in db.scalars(select(WalletEntry).where(WalletEntry.user_id == user.id).order_by(WalletEntry.id.desc()).limit(30))],
        tickets=[TicketRow.model_validate(t) for t in db.scalars(select(Ticket).where(Ticket.user_id == user.id).order_by(Ticket.id.desc()).limit(30))],
        also_worker=db.get(Partner, user.id) is not None,
    )


@customer_routes.get("/customers/{user_id}", response_model=CustomerDetail)
def one_customer(user: User = Depends(get_customer), db: Session = Depends(get_db)):
    return _customer_detail(db, user)


@customer_routes.post("/customers/{user_id}/block", response_model=CustomerDetail)
def block(user: User = Depends(get_customer), admin: User = Depends(allow("customers")), db: Session = Depends(get_db)):
    """They are logged out, and can't log in again. Bookings they made stay as they are."""
    if areas_of(db, user) is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't block an admin")
    if db.get(Partner, user.id):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "They also work with Fixora. Block them on the Workers page.")
    if not user.blocked_at:
        user.blocked_at = datetime.now(timezone.utc)
        record(db, admin, f"Blocked customer {user.name or user.phone or user.login_email}", f"/customers/{user.id}")
        db.commit()
    return _customer_detail(db, user)


@customer_routes.post("/customers/{user_id}/unblock", response_model=CustomerDetail)
def unblock(user: User = Depends(get_customer), admin: User = Depends(allow("customers")), db: Session = Depends(get_db)):
    if user.blocked_at:
        user.blocked_at = None
        record(db, admin, f"Unblocked customer {user.name or user.phone or user.login_email}", f"/customers/{user.id}")
        db.commit()
    return _customer_detail(db, user)


# --- Workers


def _work(db: Session) -> dict[int, tuple[int, int, float | None]]:
    """Each worker's jobs done, money earned (with tips) and rating."""
    rows = db.execute(
        select(Booking.partner_id, func.count(), func.sum(Booking.payout + Booking.tip), func.avg(Booking.rating))
        .where(Booking.status == "completed", Booking.partner_id.is_not(None)).group_by(Booking.partner_id)
    )
    return {who: (n, int(earned), rating and round(float(rating), 1)) for who, n, earned, rating in rows}


def _worker(p: Partner, work: dict, owed: dict[int, int], money: bool) -> dict:
    jobs, earned, rating = work.get(p.user_id, (0, 0, None))
    return dict(
        user_id=p.user_id, name=p.name, phone=p.phone, trades=p.trades, status=p.status, online=p.online and p.status == "approved",
        pincode=p.pincode, joined=p.consented_at, jobs=jobs, rating=rating,
        earned=earned if money else None, owed=owed.get(p.user_id, 0) if money else None,
    )


WORKER_ORDER = {"newest": None, "jobs": "jobs", "rating": "rating", "earned": "earned"}


@worker_routes.get("/workers", response_model=Page[WorkerRow])
def list_workers(q: str = Query("", max_length=80), show: str = "approved", sort: str = "newest", page: int = Query(1, ge=1), money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    owed = owed_to_fixora(db)
    where = []
    if show == "to_pay" and money:
        where.append(Partner.user_id.in_([who for who, n in owed.items() if n < 0]))
    elif show in ("pending", "approved", "rejected"):
        where.append(Partner.status == show)
    if q.strip():
        where.append(_matches(q, Partner.name, Partner.phone, Partner.pincode))
    work = _work(db)
    rows = [WorkerRow(**_worker(p, work, owed, money)) for p in db.scalars(select(Partner).where(*where).order_by(Partner.consented_at.desc(), Partner.user_id.desc()))]
    if by := WORKER_ORDER.get(sort):
        rows.sort(key=lambda r: getattr(r, by) or 0, reverse=True)
    if show == "to_pay" and money:
        rows.sort(key=lambda r: r.owed)
    return Page(total=len(rows), rows=rows[(page - 1) * PAGE : page * PAGE])


@worker_routes.get("/workers/{user_id}", response_model=WorkerDetail)
def one_worker(user_id: int, money: bool = Depends(sees_money), db: Session = Depends(get_db)):
    p = db.get(Partner, user_id)
    if not p:
        raise _not_found("Worker")
    bank = db.get(PartnerBank, user_id)
    row = _worker(p, _work(db), owed_to_fixora(db, user_id), money)
    mine = Booking.partner_id == user_id
    return WorkerDetail(
        **row, experience_years=p.experience_years, aadhaar_last4=p.aadhaar_last4, travel_km=p.travel_km, training=len(p.training_done),
        pay_to=pay_to(bank) if bank and money and row["owed"] < 0 else "", has_bank=bank is not None,
        helpers=[HelperRow.model_validate(h) for h in db.scalars(select(Helper).where(Helper.partner_id == user_id).order_by(Helper.id))],
        jobs_list=_rows(db, mine),
        settlements=[SettlementRow.model_validate(s) for s in db.scalars(select(Settlement).where(Settlement.partner_id == user_id).order_by(Settlement.id.desc()).limit(30))] if money else [],
        reviews=[
            ReviewRow(code=b.code, rating=b.rating, review=b.review, tags=b.review_tags, date=b.date)
            for b in db.scalars(select(Booking).where(mine, Booking.rating.is_not(None)).order_by(Booking.id.desc()).limit(20))
        ],
    )


router = APIRouter()
for part in (everyone, money_routes, booking_routes, customer_routes, worker_routes, owner_routes):
    router.include_router(part)
