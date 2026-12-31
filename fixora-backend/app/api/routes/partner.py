"""The partner (worker) app: registration, jobs and earnings."""
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.booking import Booking
from app.models.catalog import Category, Service
from app.models.partner import Partner, Settlement
from app.models.user import User
from app.schemas.partner import (
    CompleteIn, DayEarning, EarningsOut, JobsOut, LocationIn, MyJobOut, OnlineIn, OpenJobOut, PartnerIn, PartnerOut,
    RateCustomerIn, StartIn,
)
from app.services.geo import distance_km
from app.services.jobs import change, stamp, unassigned
from app.services.notify import notify
from app.services.partners import owed_to_fixora, profile
from app.services.slots import IST, starts_at
from app.services.wallet import ONLINE_CASHBACK, credit, reward_referral

router = APIRouter(prefix="/partner", tags=["partner"])

ACTIVE = {"assigned", "on_the_way", "in_progress"}
MAX_CODE_TRIES = 5
CODE_LOCK_MINUTES = 10
MAX_JOB_KM = 25  # jobs further away than this aren't offered


def _fail(code: int, message: str) -> HTTPException:
    return HTTPException(code, message)


def get_partner(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Partner:
    partner = db.get(Partner, user.id)
    if not partner:
        raise _fail(404, "You haven't registered as a professional yet")
    return partner


def get_approved_partner(partner: Partner = Depends(get_partner)) -> Partner:
    if partner.status != "approved":
        raise _fail(403, "Your account is waiting for approval")
    return partner


def get_my_job(code: str, partner: Partner = Depends(get_approved_partner), db: Session = Depends(get_db)) -> Booking:
    job = db.scalars(select(Booking).where(Booking.code == code, Booking.partner_id == partner.user_id)).first()
    if not job:
        raise _fail(404, "Job not found")
    return job


def _my_job_out(job: Booking) -> MyJobOut:
    out = MyJobOut.model_validate(job)
    if job.status in ACTIVE:
        out.customer_name, out.customer_phone, out.address = job.contact_name, job.phone, job.address
    else:
        out.customer_name = out.customer_phone = out.address = out.lat = out.lng = None
    return out


# --- Registration -----------------------------------------------------------


@router.get("/me", response_model=PartnerOut | None)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """null if this user hasn't registered as a professional."""
    partner = db.get(Partner, user.id)
    return profile(db, partner) if partner else None


@router.post("/register", response_model=PartnerOut, status_code=status.HTTP_201_CREATED)
def register(body: PartnerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if db.get(Partner, user.id):
        raise _fail(409, "You have already registered")
    if not user.phone:
        raise _fail(400, "Add your mobile number first, so customers can reach you")
    trades = list(dict.fromkeys(body.trades))
    if len(db.scalars(select(Category.slug).where(Category.slug.in_(trades))).all()) != len(trades):
        raise _fail(400, "Please pick your trades from the list")
    partner = Partner(user_id=user.id, phone=user.phone, trades=trades, **body.model_dump(exclude={"trades", "consent"}))
    user.role = "partner"  # opens the partner app at launch; permissions come from Partner.status
    db.add(partner)
    db.commit()
    return profile(db, partner)


@router.post("/online", response_model=PartnerOut)
def set_online(body: OnlineIn, partner: Partner = Depends(get_approved_partner), db: Session = Depends(get_db)):
    partner.online = body.online
    if not body.online:
        partner.lat = partner.lng = partner.located_at = None
    db.commit()
    return profile(db, partner)


@router.post("/location", status_code=status.HTTP_204_NO_CONTENT)
def set_location(body: LocationIn, partner: Partner = Depends(get_approved_partner), db: Session = Depends(get_db)):
    """The app sends this while the worker is online. A customer sees it only while the worker is on the way."""
    partner.lat, partner.lng = body.lat, body.lng
    partner.located_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()


# --- Jobs -------------------------------------------------------------------


def _distance(partner: Partner, job: Booking) -> float | None:
    """None if we don't know where one of them is."""
    if partner.lat is None or job.lat is None:
        return None
    return distance_km(partner.lat, partner.lng, job.lat, job.lng)


def _open_job_out(partner: Partner, job: Booking) -> OpenJobOut:
    out = OpenJobOut.model_validate(job)
    km = _distance(partner, job)
    out.distance_km = None if km is None else max(1, round(km))
    return out


def _on(job: Booking) -> str:
    return f"{job.code} on {job.date:%d %b} at {job.time}"


def _open_jobs(db: Session, partner: Partner) -> list[Booking]:
    """Unclaimed future bookings nearby, made up only of trades this worker does."""
    if not partner.online:
        return []
    now = datetime.now(IST)
    q = select(Booking).where(
        Booking.status == "confirmed", Booking.partner_id.is_(None), Booking.date >= now.date()
    )
    if settings.ENV != "dev":  # in dev, one login can play both sides
        q = q.where(Booking.user_id != partner.user_id)
    jobs = db.scalars(q.order_by(Booking.date, Booking.time, Booking.id).limit(100)).all()
    can_do = set(db.scalars(select(Service.id).where(Service.category_slug.in_(partner.trades))))
    return [j for j in jobs if starts_at(j.date, j.time) > now and all(i.service_id in can_do for i in j.items)
            and (_distance(partner, j) or 0) <= min(MAX_JOB_KM, partner.travel_km)]


@router.get("/jobs", response_model=JobsOut)
def jobs(partner: Partner = Depends(get_approved_partner), db: Session = Depends(get_db)):
    mine = db.scalars(
        select(Booking)
        .where(Booking.partner_id == partner.user_id)
        .order_by(Booking.date.desc(), Booking.time.desc(), Booking.id.desc())
        .limit(100)
    )
    return JobsOut(
        open=[_open_job_out(partner, j) for j in _open_jobs(db, partner)],
        mine=[_my_job_out(j) for j in mine],
    )


@router.post("/jobs/{code}/accept", response_model=MyJobOut)
def accept(code: str, partner: Partner = Depends(get_approved_partner), db: Session = Depends(get_db)):
    job = next((j for j in _open_jobs(db, partner) if j.code == code), None)
    taken = "Someone else has taken this job, or it was cancelled"
    if not job:
        raise _fail(409, taken)
    clash = select(Booking.id).where(
        Booking.partner_id == partner.user_id,
        Booking.date == job.date,
        Booking.time == job.time,
        Booking.status.in_(ACTIVE),
    )
    if db.scalars(clash).first():
        raise _fail(409, "You already have a job at that time")
    change(
        db, job, {"confirmed"}, taken,
        # The customer may have moved it since this worker looked.
        Booking.partner_id.is_(None), Booking.date == job.date, Booking.time == job.time,
        also=lambda: notify(db, job.user_id, f"{partner.name} is coming", f"They accepted {_on(job)}.", f"/track?code={job.code}"),
        status="assigned", partner_id=partner.user_id, history=stamp(job.history, "assigned"),
    )
    return _my_job_out(job)


@router.post("/jobs/{code}/release", response_model=OpenJobOut)
def release(job: Booking = Depends(get_my_job), db: Session = Depends(get_db)):
    """Give the job back so another worker can take it."""
    return change(
        db, job, {"assigned"}, "You can't give up this job any more",
        Booking.partner_id == job.partner_id,
        also=lambda: notify(db, job.user_id, "Finding another professional", f"Yours can no longer make {_on(job)}. We're looking for someone else.", f"/track?code={job.code}"),
        **unassigned(job.history),
    )


@router.post("/jobs/{code}/set-off", response_model=MyJobOut)
def set_off(job: Booking = Depends(get_my_job), db: Session = Depends(get_db)):
    # The customer can't cancel after this, so don't allow it days early.
    # Dev skips the rule, or nothing could be tested after the day's last slot.
    if settings.ENV != "dev" and datetime.now(IST).date() < job.date:
        raise _fail(409, "You can set off on the day of the visit")
    change(
        db, job, {"assigned"}, "This job was changed or cancelled",
        Booking.partner_id == job.partner_id,
        also=lambda: notify(db, job.user_id, f"{job.pro_name} is on the way", "Share the start code only when they reach you.", f"/track?code={job.code}"),
        status="on_the_way", history=stamp(job.history, "on_the_way"),
    )
    return _my_job_out(job)


@router.post("/jobs/{code}/start", response_model=MyJobOut)
def start(body: StartIn, job: Booking = Depends(get_my_job), db: Session = Depends(get_db)):
    """The customer's code proves the worker is at the door."""
    if job.status != "on_the_way":
        raise _fail(409, "Set off for this job before starting it")
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if job.code_locked_until and job.code_locked_until > now:
        raise _fail(429, f"Too many wrong codes. Try again in {CODE_LOCK_MINUTES} minutes.")
    if not secrets.compare_digest(body.start_code, job.start_otp):
        job.code_tries += 1
        if job.code_tries >= MAX_CODE_TRIES:
            job.code_tries, job.code_locked_until = 0, now + timedelta(minutes=CODE_LOCK_MINUTES)
        db.commit()
        raise _fail(400, "That code isn't right. Ask the customer for the code in their app.")
    change(
        db, job, {"on_the_way"}, "This job was changed",
        Booking.partner_id == job.partner_id,
        status="in_progress", history=stamp(job.history, "in_progress"),
    )
    return _my_job_out(job)


@router.post("/jobs/{code}/complete", response_model=MyJobOut)
def complete(body: CompleteIn, job: Booking = Depends(get_my_job), db: Session = Depends(get_db)):
    def also():
        if body.payment_collected:  # unless the customer has just paid online
            db.execute(
                update(Booking).where(Booking.id == job.id, Booking.payment_status == "due")
                .values(payment_status="collected").execution_options(synchronize_session=False)
            )
        paid_online = select(Booking.id).where(Booking.id == job.id, Booking.payment_status == "paid", Booking.payment_method == "online")
        if db.scalar(paid_online):
            credit(db, job.user_id, ONLINE_CASHBACK, f"Cashback for paying {job.code} online")
        reward_referral(db, job.user_id)
        notify(db, job.user_id, "Job complete", f"How did {job.pro_name} do? Rate your visit.", f"/rate?code={job.code}")

    change(
        db, job, {"in_progress"}, "Start this job before completing it",
        Booking.partner_id == job.partner_id,
        also=also, status="completed", history=stamp(job.history, "completed"),
    )
    return _my_job_out(job)


@router.post("/jobs/{code}/rate-customer", response_model=MyJobOut)
def rate_customer(body: RateCustomerIn, job: Booking = Depends(get_my_job), db: Session = Depends(get_db)):
    change(db, job, {"completed"}, "You can rate a customer once, after the job", Booking.customer_rating.is_(None), customer_rating=body.rating)
    return _my_job_out(job)


# --- Earnings ---------------------------------------------------------------


@router.get("/earnings", response_model=EarningsOut)
def earnings(partner: Partner = Depends(get_approved_partner), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Booking.history, (Booking.payout + Booking.tip).label("payout"), Booking.total, Booking.payment_status, Booking.rating).where(
            Booking.partner_id == partner.user_id, Booking.status == "completed"
        )
    ).all()
    today = datetime.now(IST).date()
    monday = today - timedelta(days=today.weekday())
    per_day = {monday + timedelta(days=i): 0 for i in range(7)}
    week_jobs = 0
    for r in rows:
        day = datetime.fromisoformat(r.history["completed"]).astimezone(IST).date()
        if day in per_day:
            per_day[day] += r.payout
            week_jobs += 1
    all_time = sum(r.payout for r in rows)
    collected = [r for r in rows if r.payment_status == "collected"]
    ratings = [r.rating for r in rows if r.rating]
    return EarningsOut(
        today=per_day[today],
        week=sum(per_day.values()),
        week_jobs=week_jobs,
        days=[DayEarning(date=d, amount=a) for d, a in per_day.items()],
        all_time=all_time,
        jobs_done=len(rows),
        rating=round(sum(ratings) / len(ratings), 2) if ratings else None,
        collected=sum(r.total for r in collected),
        owed_to_fixora=owed_to_fixora(db, partner.user_id).get(partner.user_id, 0),
        settlements=db.scalars(
            select(Settlement).where(Settlement.partner_id == partner.user_id).order_by(Settlement.id.desc()).limit(20)
        ).all(),
    )


if settings.ENV == "dev":

    @router.post("/dev-approve", response_model=PartnerOut)
    def dev_approve(partner: Partner = Depends(get_partner), db: Session = Depends(get_db)):
        """DEV ONLY: approve yourself. For real workers use `python -m app.admin`."""
        partner.status = "approved"
        db.commit()
        return profile(db, partner)
