"""Reports for the admin website: tables to read, print or open in Excel.

Money counts on the day a job was finished, like on the dashboard, so the two always agree.
"""
from collections.abc import Callable
from datetime import date, datetime, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.booking import Booking, BookingItem
from app.models.catalog import Category, Service
from app.models.partner import Partner, Settlement
from app.models.payment import Payment
from app.models.user import User
from app.schemas.crm import Bucket
from app.schemas.report import Cell, Column, ReportOut, Table
from app.services.partners import owed_to_fixora
from app.services.stats import buckets, ist, midnight, plus_sold, utc

MAX_ROWS = 20_000


class TooMuch(Exception):
    """More rows than a browser should be sent."""


def _columns(text: str) -> list[Column]:
    """"Day:day, Jobs:number, Name" as columns."""
    return [Column(label=label, kind=kind or "text") for label, _, kind in (c.strip().partition(":") for c in text.split(","))]


def _table(title: str, columns: str, rows: list[list[Cell]], note: str = "", add_up: bool = True) -> Table:
    """The last row adds up the money and the counts."""
    cols = _columns(columns)
    total = None
    if add_up and len(rows) > 1:
        total = [sum(r[i] or 0 for r in rows) if c.kind in ("money", "number") else None for i, c in enumerate(cols)]
        total[0] = "Total"
    return Table(title=title, note=note, columns=cols, rows=rows, total=total)


def _span(first: date, last: date) -> tuple[datetime, datetime]:
    """Both days included, as times are stored."""
    return utc(midnight(first)), utc(midnight(last + timedelta(days=1)))


def _done(first: date, last: date) -> tuple:
    a, b = _span(first, last)
    return Booking.status == "completed", Booking.completed_at >= a, Booking.completed_at < b


def _check_size(db: Session, *where) -> None:
    if db.scalar(select(func.count()).select_from(Booking).where(*where)) > MAX_ROWS:
        raise TooMuch


def _day(d: date) -> str:
    return f"{d.day} {d:%b %Y}"


def _period(key: str, by: str, first: date, last: date) -> Cell:
    """A part week at either end says which days it has."""
    if by == "month":
        return f"{date.fromisoformat(key + '-01'):%B %Y}"
    day = date.fromisoformat(key)
    if by == "day":
        return day
    return f"{_day(max(day, first))} – {_day(min(day + timedelta(days=6), last))}"


HEAD = {"day": "Day:day", "week": "Week", "month": "Month"}


def _income(db: Session, first: date, last: date, by: str) -> ReportOut:
    found = buckets(db, first, last, by)
    rows = [[_period(b.key, by, first, last), b.jobs, b.sales, b.discounts, b.gst, b.workers, b.income, b.plus, b.rewards] for b in found]
    return ReportOut(by=by, buckets=[Bucket.model_validate(b.model_dump()) for b in found], tables=[_table(
        "Income", f"{HEAD[by]}, Jobs:number, Customers paid:money, Discounts given:money, GST:money, Workers get:money, Fixora earns:money, Plus sold:money, Cashback and referrals:money", rows,
        "Customers paid = GST + workers + Fixora. Discounts are already taken off. Plus is extra income, and cashback and referrals are an extra cost: neither is inside “Fixora earns”.",
    )])


def _visitors(db: Session, first: date, last: date, by: str) -> ReportOut:
    rows = [
        [_period(b.key, by, first, last), b.visitors, b.new_customers, b.bookings, b.cancelled, round(b.bookings * 100 / b.visitors, 1) if b.visitors else None]
        for b in buckets(db, first, last, by)
    ]
    table = _table("People who opened the app", f"{HEAD[by]}, Opened the app:number, New customers:number, Bookings made:number, Cancelled:number, Bookings per 100 people:number", rows,
                   "Someone who comes back counts once in each row, so the total counts them again.")
    if table.total:
        table.total[5] = round(table.total[3] * 100 / table.total[1], 1) if table.total[1] else None
    return ReportOut(tables=[table])


def _gst(db: Session, first: date, last: date, by: str) -> ReportOut:
    done = _done(first, last)
    _check_size(db, *done)
    before = Booking.total - Booking.tax
    rates = db.execute(select(Booking.gst_percent, func.count(), func.sum(before), func.sum(Booking.tax), func.sum(Booking.total)).where(*done).group_by(Booking.gst_percent).order_by(Booking.gst_percent))
    jobs = db.execute(select(Booking.completed_at, Booking.code, before, Booking.gst_percent, Booking.tax, Booking.total).where(*done).order_by(Booking.completed_at, Booking.id))
    plus = db.scalar(select(func.coalesce(func.sum(Payment.amount), 0)).where(*plus_sold(*_span(first, last))))
    return ReportOut(tables=[
        _table("GST in all", "GST rate:percent, Jobs:number, Before GST:money, GST:money, With GST:money", [list(r) for r in rates],
               f"Only jobs. Fixora Plus was also sold for ₹{plus:,} in these dates, and no GST is worked out for it: ask your accountant." if plus else ""),
        _table("Every job", "Finished:day, Booking, Before GST:money, GST rate:percent, GST:money, With GST:money", [[ist(at).date(), *rest] for at, *rest in jobs]),
    ])


def _workers(db: Session, first: date, last: date, by: str) -> ReportOut:
    done = _done(first, last)
    jobs = {who: rest for who, *rest in db.execute(
        select(Booking.partner_id, func.count(), func.sum(Booking.payout), func.sum(Booking.tip), func.sum(case((Booking.payment_status == "collected", Booking.total), else_=0)))
        .where(*done, Booking.partner_id.is_not(None)).group_by(Booking.partner_id)
    )}
    a, b = _span(first, last)
    moved = {who: rest for who, *rest in db.execute(
        select(Settlement.partner_id, func.sum(case((Settlement.amount < 0, -Settlement.amount), else_=0)), func.sum(case((Settlement.amount > 0, Settlement.amount), else_=0)))
        .where(Settlement.created_at >= a, Settlement.created_at < b).group_by(Settlement.partner_id)
    )}
    owed = owed_to_fixora(db)
    rows = [
        [p.name, _phone(p.phone), *map(int, jobs.get(p.user_id, (0, 0, 0, 0))), *map(int, moved.get(p.user_id, (0, 0))), -owed.get(p.user_id, 0)]
        for p in db.scalars(select(Partner).where(Partner.user_id.in_([*jobs, *moved])))
    ]
    rows.sort(key=lambda r: (-r[3], r[0]))
    return ReportOut(tables=[_table(
        "Workers", "Worker, Phone, Jobs:number, Their pay:money, Tips:money, Cash they took:money, Fixora paid them:money, They paid Fixora:money, To pay them today:money", rows,
        "The last column is today’s, for all their jobs. Below zero, they owe Fixora.",
    )])


def _services(db: Session, first: date, last: date, by: str) -> ReportOut:
    done = _done(first, last)
    amount = func.sum(BookingItem.price * BookingItem.qty)
    found = db.execute(
        select(func.max(BookingItem.name), func.max(Category.label), func.count(func.distinct(BookingItem.booking_id)), func.sum(BookingItem.qty), amount, func.avg(Booking.rating))
        .join(Booking, Booking.id == BookingItem.booking_id).outerjoin(Service, Service.id == BookingItem.service_id).outerjoin(Category, Category.slug == Service.category_slug)
        .where(*done).group_by(BookingItem.service_id).order_by(amount.desc())
    )
    rows = [[name, label, jobs, int(qty), int(rupees), rating and round(float(rating), 1)] for name, label, jobs, qty, rupees, rating in found]
    groups: dict[str, list[int]] = {}
    for _, label, jobs, qty, rupees, _ in rows:
        row = groups.setdefault(label or "No longer there", [0, 0])
        row[0] += qty
        row[1] += rupees
    whole = sum(r for _, r in groups.values())
    shares = [[label, qty, rupees, round(rupees * 100 / whole, 1) if whole else None] for label, (qty, rupees) in sorted(groups.items(), key=lambda g: -g[1][1])]
    note = "The price of the work, before visit fee, discounts and GST."
    return ReportOut(tables=[
        _table("By category", "Category, Times done:number, Price of the work:money, Share:percent", shares, note),
        _table("By service", "Service, Category, Jobs:number, Times done:number, Price of the work:money, Rating:rating", rows, "A job with two services counts for both."),
    ])


def _areas(db: Session, first: date, last: date, by: str) -> ReportOut:
    jobs = func.count()
    found = db.execute(
        select(Booking.area, jobs, func.count(func.distinct(Booking.user_id)), func.sum(Booking.total), func.sum(Booking.total - Booking.tax - Booking.payout))
        .where(*_done(first, last)).group_by(Booking.area).order_by(jobs.desc(), Booking.area)
    )
    return ReportOut(tables=[_table("Areas", "Area, Jobs:number, Customers:number, Customers paid:money, Fixora earns:money", [[area or "Not known", *map(int, rest)] for area, *rest in found])])


def _customers(db: Session, first: date, last: date, by: str) -> ReportOut:
    done = _done(first, last)
    began = select(Booking.user_id, func.min(Booking.completed_at).label("first")).where(Booking.status == "completed").group_by(Booking.user_id).subquery()
    paid = func.sum(Booking.total)
    found = db.execute(
        select(User.name, User.phone, User.deleted_at, began.c.first, func.count(), paid).join(User, User.id == Booking.user_id).join(began, began.c.user_id == User.id)
        .where(*done).group_by(User.id, User.name, User.phone, User.deleted_at, began.c.first).order_by(paid.desc(), User.id)
    )
    start, _ = _span(first, last)
    rows = [["Deleted account" if gone else name or "No name", _phone(phone), "New" if since >= start else "Came back", ist(since).date(), n, int(rupees)] for name, phone, gone, since, n, rupees in found]
    kinds = []
    for kind, label in (("New", "New: their first job was in these dates"), ("Came back", "Came back: had a job before these dates")):
        mine = [r for r in rows if r[2] == kind]
        kinds.append([label, len(mine), sum(r[4] for r in mine), sum(r[5] for r in mine)])
    return ReportOut(tables=[
        _table("New and returning", "Customers, People:number, Jobs:number, They paid:money", kinds),
        _table("Every customer", "Customer, Phone, Kind, First job:day, Jobs:number, They paid:money", rows, "Customers with a finished job in these dates."),
    ])


STATUS = {"confirmed": "Needs a worker", "assigned": "Worker ready", "on_the_way": "On the way", "in_progress": "Working now", "completed": "Done", "cancelled": "Cancelled"}
PAID = {"due": "Not paid", "paid": "Paid online", "collected": "Paid to worker", "refunded": "Refunded"}


def _bookings(db: Session, first: date, last: date, by: str) -> ReportOut:
    where = (Booking.date >= first, Booking.date <= last)
    _check_size(db, *where)
    rows = [
        [b.date, b.time, b.code, ", ".join(f"{i.name}{f' × {i.qty}' if i.qty > 1 else ''}" for i in b.items), b.contact_name, _phone(b.phone), b.area, b.pro_name, STATUS[b.status],
         PAID[b.payment_status] if b.status != "cancelled" or b.payment_status == "refunded" else None, b.coupon, b.total]
        for b in db.scalars(select(Booking).where(*where).order_by(Booking.date, Booking.time, Booking.id))
    ]
    return ReportOut(tables=[_table("Bookings", "Visit:day, Time, Booking, Services, Customer, Phone, Area, Worker, Status, Payment, Offer, Bill:money", rows, "Every booking with its visit in these dates, cancelled ones too.", add_up=False)])


def _phone(phone: str | None) -> str | None:
    """With a space, so Excel doesn't turn it into 9.19E+11."""
    return f"{phone[3:8]} {phone[8:]}" if phone and phone.startswith("+91") else phone


# What each report needs besides "money", and how it's made.
REPORTS: dict[str, tuple[str | None, Callable[[Session, date, date, str], ReportOut]]] = {
    "income": (None, _income), "gst": (None, _gst), "services": (None, _services), "areas": (None, _areas), "visitors": (None, _visitors),
    "workers": ("workers", _workers), "customers": ("customers", _customers), "bookings": ("bookings", _bookings),
}
