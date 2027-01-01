"""The numbers on the admin dashboard and in the income report.

A job counts on the day it was finished, in Indian time. Of what the customer pays, the worker gets
`payout`, the government gets `tax`, and Fixora earns the rest. Tips go to the worker on top.
"""
from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.orm import Session

from app.models.admin import Visit
from app.models.booking import CANCELLED, Booking, BookingItem
from app.models.message import Ticket
from app.models.partner import Helper, Partner
from app.models.payment import Payment, WalletEntry
from app.models.user import User
from app.schemas.crm import Attention, BusyCell, DashboardOut, NowOut, RankRow, ReportBucket, TodayVisit, Totals
from app.services.partners import owed_to_fixora
from app.services.slots import IST
from app.services.wallet import REFERRAL

DAILY_UP_TO = 62  # longer ranges are shown by month
BUSY_DAYS = 90


def utc(moment: datetime) -> datetime:
    """How times are stored: UTC, without a zone."""
    return moment.astimezone(timezone.utc).replace(tzinfo=None)


def ist(stored: datetime) -> datetime:
    return stored.replace(tzinfo=timezone.utc).astimezone(IST)


def midnight(day: date) -> datetime:
    return datetime.combine(day, time(), IST)


def _customers() -> ColumnElement[bool]:
    return User.id.not_in(select(Partner.user_id))


def plus_sold(a: datetime, b: datetime) -> tuple:
    return Payment.purpose == "plus", Payment.status == "paid", Payment.created_at >= a, Payment.created_at < b


def _rewards(a: datetime, b: datetime) -> tuple:
    kinds = or_(WalletEntry.label.like("Cashback%"), WalletEntry.label == REFERRAL)
    return WalletEntry.created_at >= a, WalletEntry.created_at < b, kinds


def _totals(db: Session, start: datetime, end: datetime) -> Totals:
    """`start` and `end` are Indian times; `end` is just after the last moment."""
    a, b = utc(start), utc(end)
    done = (Booking.status == "completed", Booking.completed_at >= a, Booking.completed_at < b)

    def total(what, *where) -> int:
        return int(db.scalar(select(func.coalesce(func.sum(what), 0)).where(*where)))

    def count(model, *where) -> int:
        return db.scalar(select(func.count()).select_from(model).where(*where))

    sales, workers, gst, discounts, tips, jobs = db.execute(
        select(*(func.coalesce(func.sum(c), 0) for c in (Booking.total, Booking.payout, Booking.tax, Booking.discount + Booking.method_discount, Booking.tip)), func.count()).where(*done)
    ).one()
    return Totals(
        sales=sales, workers=workers, gst=gst, income=sales - workers - gst, discounts=discounts, tips=tips, jobs=jobs,
        unpaid=total(Booking.total, *done, Booking.payment_status == "due"),
        plus=total(Payment.amount, *plus_sold(a, b)),
        rewards=total(WalletEntry.amount, *_rewards(a, b)),
        bookings=count(Booking, Booking.created_at >= a, Booking.created_at < b),
        cancelled=count(Booking, Booking.created_at >= a, Booking.created_at < b, Booking.status == CANCELLED),
        new_customers=count(User, _customers(), User.created_at >= a, User.created_at < b),
        visitors=db.scalar(select(func.count(func.distinct(Visit.visitor))).where(Visit.day >= start.date(), Visit.day <= (end - timedelta(microseconds=1)).date())),
    )


def monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


def buckets(db: Session, first: date, last: date, by: str) -> list[ReportBucket]:
    """One for each hour, day, week (named by its Monday) or month, also when nothing happened."""
    a, b = utc(midnight(first)), utc(midnight(last + timedelta(days=1)))

    def key(moment: datetime | date) -> str:
        if by == "week":
            moment = monday(moment.date() if isinstance(moment, datetime) else moment)
        return moment.strftime({"hour": "%H", "day": "%Y-%m-%d", "week": "%Y-%m-%d", "month": "%Y-%m"}[by])

    found: dict[str, ReportBucket] = defaultdict(lambda: ReportBucket(key=""))
    rows = select(Booking.completed_at, Booking.total, Booking.payout, Booking.tax, Booking.discount + Booking.method_discount).where(
        Booking.status == "completed", Booking.completed_at >= a, Booking.completed_at < b
    )
    for at, total, payout, tax, discount in db.execute(rows):
        k = found[key(ist(at))]
        k.sales += total
        k.workers += payout
        k.gst += tax
        k.income += total - payout - tax
        k.discounts += discount
        k.jobs += 1
    for at, in db.execute(select(User.created_at).where(_customers(), User.created_at >= a, User.created_at < b)):
        found[key(ist(at))].new_customers += 1
    for at, state in db.execute(select(Booking.created_at, Booking.status).where(Booking.created_at >= a, Booking.created_at < b)):
        k = found[key(ist(at))]
        k.bookings += 1
        k.cancelled += state == CANCELLED
    for at, amount in db.execute(select(Payment.created_at, Payment.amount).where(*plus_sold(a, b))):
        found[key(ist(at))].plus += amount
    for at, amount in db.execute(select(WalletEntry.created_at, WalletEntry.amount).where(*_rewards(a, b))):
        found[key(ist(at))].rewards += amount
    if by in ("week", "month"):  # someone who comes back counts once
        seen: dict[str, set[str]] = defaultdict(set)
        for day, visitor in db.execute(select(Visit.day, Visit.visitor).where(Visit.day >= first, Visit.day <= last)):
            seen[key(day)].add(visitor)
        for k, people in seen.items():
            found[k].visitors = len(people)
    elif by == "day":
        for day, n in db.execute(select(Visit.day, func.count()).where(Visit.day >= first, Visit.day <= last).group_by(Visit.day)):
            found[key(day)].visitors = n

    if by == "hour":  # the working day, and any hours outside it that had something
        used = [int(k) for k in found]
        keys = [f"{h:02d}" for h in range(min([8, *used]), max([20, *used]) + 1)]
    elif by == "week":
        keys = [key(monday(first) + timedelta(weeks=i)) for i in range((monday(last) - monday(first)).days // 7 + 1)]
    elif by == "day":
        keys = [key(first + timedelta(days=i)) for i in range((last - first).days + 1)]
    else:
        months = (last.year - first.year) * 12 + last.month - first.month + 1
        keys = [f"{first.year + (first.month - 1 + i) // 12}-{(first.month - 1 + i) % 12 + 1:02d}" for i in range(months)]
    return [found[k].model_copy(update={"key": k}) for k in keys]


def dashboard(db: Session, first: date, last: date) -> DashboardOut:
    """Both days are included. Compared with the same number of days just before."""
    now = datetime.now(IST)
    days = (last - first).days + 1
    end = min(midnight(last + timedelta(days=1)), max(now, midnight(first)))
    back = timedelta(days=days)
    done = (Booking.status == "completed", Booking.completed_at >= utc(midnight(first)), Booking.completed_at < utc(end))

    amount = func.sum(BookingItem.price * BookingItem.qty)
    services = db.execute(
        select(func.max(BookingItem.name), func.count(func.distinct(BookingItem.booking_id)), amount)
        .join(Booking, Booking.id == BookingItem.booking_id).where(*done)
        .group_by(BookingItem.service_id).order_by(amount.desc()).limit(6)
    )
    jobs = func.count()
    areas = db.execute(
        select(Booking.area, jobs, func.sum(Booking.total)).where(*done, Booking.area != "").group_by(Booking.area).order_by(jobs.desc(), Booking.area).limit(6)
    )
    by = "hour" if days == 1 else "day" if days <= DAILY_UP_TO else "month"
    return DashboardOut(
        by=by,
        totals=_totals(db, midnight(first), end),
        # Part of a day is compared with the same part of the earlier one.
        before=_totals(db, midnight(first) - back, end - back),
        buckets=buckets(db, first, last, by),
        services=[RankRow(name=n, jobs=j, amount=a) for n, j, a in services],
        areas=[RankRow(name=n, jobs=j, amount=a) for n, j, a in areas],
    )


def right_now(db: Session, areas: set[str]) -> NowOut:
    """Only what someone with these areas may see."""
    today = datetime.now(IST).date()

    def count(model, *where) -> int:
        return db.scalar(select(func.count()).select_from(model).where(*where))

    def waiting(amount, *needs: str) -> int:
        return amount if areas >= set(needs) else 0

    visits = db.scalars(select(Booking).where(Booking.date == today, Booking.status != CANCELLED).order_by(Booking.time, Booking.id).limit(300))
    owed = owed_to_fixora(db)
    to_pay = [-n for n in owed.values() if n < 0]
    unpaid = db.execute(
        select(func.count(), func.coalesce(func.sum(Booking.total), 0)).where(Booking.status == "completed", Booking.payment_status == "due")
    ).one()
    busy: dict[tuple[int, str], int] = defaultdict(int)
    for day, at, n in db.execute(
        select(Booking.date, Booking.time, func.count()).where(Booking.date > today - timedelta(days=BUSY_DAYS), Booking.date <= today, Booking.status != CANCELLED)
        .group_by(Booking.date, Booking.time)
    ):
        busy[day.weekday(), at] += n
    return NowOut(
        today=today,
        visits=[
            TodayVisit(code=b.code, time=b.time, status=b.status, customer=b.contact_name, worker=b.pro_name, service=b.items[0].name if b.items else "", more=max(0, len(b.items) - 1))
            for b in visits
        ] if "bookings" in areas else [],
        attention=Attention(
            no_worker=waiting(count(Booking, Booking.status == "confirmed", Booking.date >= today), "bookings"),
            workers_waiting=waiting(count(Partner, Partner.status == "pending"), "workers"),
            helpers_waiting=waiting(count(Helper, Helper.status == "pending"), "support"),
            messages=waiting(count(Ticket, Ticket.status == "open"), "support"),
            refunds=waiting(count(Payment, Payment.status == "refund_due"), "support"),
            to_pay=waiting(len(to_pay), "money", "workers"), to_pay_amount=waiting(sum(to_pay), "money", "workers"),
            unpaid=waiting(unpaid[0], "money", "bookings"), unpaid_amount=waiting(unpaid[1], "money", "bookings"),
        ),
        workers_online=count(Partner, Partner.status == "approved", Partner.online.is_(True)),
        workers=count(Partner, Partner.status == "approved"),
        customers=count(User, _customers(), User.deleted_at.is_(None)),
        busy=[BusyCell(weekday=d, time=t, visits=n) for (d, t), n in sorted(busy.items())],
    )
