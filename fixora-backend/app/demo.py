"""A practice server for the admin website, full of made-up customers, workers and bookings.

    python -m app.demo

It makes a new `demo.db` each time and runs on port 8020. Your own database is never opened.
Log in on the website with 6000000001; the code is shown on the screen. 6000000002 answers customers and
6000000003 does the money: they see only their own pages.
"""
import os
import random
import uuid
from datetime import datetime, time, timedelta, timezone
from pathlib import Path

ADMIN, SUPPORT, ACCOUNTS = "+916000000001", "+916000000002", "+916000000003"
PORT = 8020
DEMO_DB = Path(__file__).resolve().parents[1] / "demo.db"

if __name__ == "__main__":  # before anything opens a database
    os.environ.update(DATABASE_URL=f"sqlite:///{DEMO_DB.as_posix()}", ENV="dev", ADMIN_PHONES=ADMIN, CORS_ORIGINS="*")
    # Nothing here may send a message or take a payment.
    for name in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SID", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "BREVO_API_KEY", "EMAIL_FROM",
                 "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "DEMO_PHONES", "DEMO_CODE", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"):
        os.environ[name] = ""

from sqlalchemy import select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.models.address import Address  # noqa: E402
from app.models.admin import AdminLog, Staff, Visit  # noqa: E402
from app.models.booking import Booking, BookingItem  # noqa: E402
from app.models.catalog import Service  # noqa: E402
from app.models.coupon import Coupon  # noqa: E402
from app.models.message import Ticket  # noqa: E402
from app.models.partner import Helper, Partner, PartnerBank, Settlement  # noqa: E402
from app.models.payment import Payment, WalletEntry  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.coupons import discount  # noqa: E402
from app.services.pricing import compute_bill, partner_payout, rules  # noqa: E402
from app.services.slots import IST, SLOT_TIMES, starts_at  # noqa: E402

FIRST = "Asha Ravi Meena Arjun Priya Sanjay Kavita Imran Neha Vikram Pooja Farhan Sunita Rahul Anita Deepak Shreya Manoj Fatima Karan Lakshmi Amit Divya Joseph Ritu Suresh Nisha Harpreet Gauri Naveen Zoya Tarun Isha Mohan Rekha Aditya Simran Vivek Jaya Nikhil".split()
LAST = "Sharma Khan Verma Singh Gupta Nair Das Patel Reddy Yadav Mehta Joshi Iyer Bose Kaur Mishra Chauhan Ansari Pillai Saxena Rao Thakur Fernandes Jain Malik".split()
AREAS = [("Sector 62, Noida", "201309", 28.627, 77.365, 9), ("Indirapuram, Ghaziabad", "201014", 28.641, 77.371, 7), ("Sector 137, Noida", "201305", 28.507, 77.406, 5),
         ("Vaishali, Ghaziabad", "201010", 28.645, 77.340, 4), ("Sector 18, Noida", "201301", 28.570, 77.321, 4), ("Crossings Republik, Ghaziabad", "201016", 28.633, 77.434, 3),
         ("Mayur Vihar, Delhi", "110091", 28.604, 77.295, 3), ("Greater Noida West", "201318", 28.599, 77.441, 2)]
HOURS = [6, 9, 12, 13, 9, 6, 8, 10, 7]  # how popular each visit time is
REVIEWS = ["On time and very neat work.", "Polite, and explained everything.", "Good work, but came a little late.", "Very happy. Will book again.", "Cleaned up after finishing. Great!", "Fair price and quick.", "", "", ""]
TICKETS = [("Payments & refunds", "I paid online but my friend paid the worker in cash too. Please check."), ("Service quality", "The tap has started dripping again after two weeks."),
           ("Booking & reschedule", "Can someone come before 8 in the morning?"), ("My money", "When will I get my payment for this week?")]
TRADES = [["cleaning"], ["cleaning", "pest"], ["plumbing"], ["electrician", "ac"], ["ac"], ["carpenter"], ["painting"], ["salon"], ["electrician"], ["cleaning"], ["plumbing", "carpenter"], ["salon"]]


def fill(db: Session, months: int = 13, now: datetime | None = None, seed: int = 7) -> None:
    """Follows the same prices and steps as real bookings, from a small start to a busy present."""
    rnd = random.Random(seed)
    now = now or datetime.now(timezone.utc)
    today = now.astimezone(IST).date()
    days = months * 30
    begin = today - timedelta(days=days)
    now_rules = rules(db)
    services = list(db.scalars(select(Service).order_by(Service.id)))
    # Everyday jobs are booked more than big ones.

    def stored(moment: datetime) -> datetime:
        return moment.astimezone(timezone.utc).replace(tzinfo=None)

    # --- Offers: some over, some running, one still to come

    def season(month: int, day: int, length: int) -> dict:
        first = datetime(today.year, month, day).date()
        first = first if first <= today else first.replace(year=today.year - 1)
        return dict(starts_on=first, ends_on=first + timedelta(days=length), created_at=datetime(first.year, first.month, first.day) - timedelta(days=5))

    offers = [db.merge(c) for c in (
        Coupon(code="SUMMERAC", percent=15, max_off=200, category_slug="ac", per_customer=1, **season(4, 15, 60)),
        Coupon(code="DIWALI150", amount=150, min_spend=999, per_customer=1, **season(10, 10, 28)),
        Coupon(code="FRESH100", amount=100, min_spend=799, per_customer=2, starts_on=today - timedelta(days=12), ends_on=today + timedelta(days=9), created_at=stored(now - timedelta(days=13))),
        Coupon(code="SOCIETY25", percent=25, max_off=300, total_uses=60, listed=False, paused=True, created_at=stored(now - timedelta(days=90))),
        Coupon(code="WEEKEND10", percent=10, max_off=150, starts_on=today + timedelta(days=8), ends_on=today + timedelta(days=22), created_at=stored(now - timedelta(days=1))),
    )]
    welcome = db.get(Coupon, "FIXORA20")
    welcome.created_at = stored(now - timedelta(days=days))
    db.flush()
    had: set[tuple[int, str]] = set()

    def pick_offer(user: User, service: Service, made: datetime, spend: int, first: bool) -> Coupon | None:
        if first and rnd.random() < 0.55:
            return welcome
        on = made.astimezone(IST).date()
        for c in offers[:4]:
            begins = c.starts_on or stored(now - timedelta(days=90)).date()
            if begins <= on <= (c.ends_on or today - timedelta(days=30)) and spend >= (c.min_spend or 0) and c.category_slug in (None, service.category_slug) and (user.id, c.code) not in had and rnd.random() < (0.05 if c.code == "SOCIETY25" else 0.35):
                had.add((user.id, c.code))
                return c
        return None

    weight = {s.id: 14 if s.popular else max(1.5, 9 - s.price / 400) for s in services}

    def at(day, hour: float) -> datetime:
        return datetime.combine(day, time(), IST) + timedelta(hours=hour)

    def name() -> str:
        return f"{rnd.choice(FIRST)} {rnd.choice(LAST)}"

    used = 0

    def phone() -> str:
        nonlocal used
        used += 1
        return f"+9160{seed:02d}{used:06d}"

    # --- Workers

    workers: list[Partner] = []
    for i in range(38):
        joined = begin + timedelta(days=int(days * (i / 38) ** 1.2 * 0.95))
        who = User(phone=phone(), name=name(), role="partner", created_at=stored(at(joined, 11)))
        db.add(who)
        db.flush()
        area = rnd.choice(AREAS)
        p = Partner(
            user_id=who.id, name=who.name, phone=who.phone, trades=TRADES[i % len(TRADES)], experience_years=rnd.randint(1, 15), pincode=area[1],
            aadhaar_last4=f"{rnd.randint(0, 9999):04d}", status="approved" if i < 34 else "pending", online=rnd.random() < 0.7,
            consented_at=stored(at(joined, 11) if i < 34 else now - timedelta(hours=rnd.randint(2, 60))),
            lat=area[2] + rnd.uniform(-0.01, 0.01), lng=area[3] + rnd.uniform(-0.01, 0.01), training_done=["app", "arrive", "customer", "safety", "money"][: rnd.randint(1, 5)],
        )
        db.add(p)
        if i < 34:
            workers.append(p)
            if i % 5:
                db.flush()
                db.add(PartnerBank(partner_id=p.user_id, account_name=p.name, account_number=f"{rnd.randint(10**11, 10**12 - 1)}", ifsc="DEMO0001234", upi=f"demo{p.user_id}@upi" if i % 2 else ""))
    db.flush()
    db.add_all([Helper(partner_id=workers[1].user_id, name="Demo Helper One", phone=phone()), Helper(partner_id=workers[4].user_id, name="Demo Helper Two", phone=phone(), status="approved")])

    # --- Customers and their bookings, day by day

    customers: list[tuple[User, Address]] = []
    booked: dict[int, int] = {}
    taken: set[tuple[int, object, str]] = set()
    skill = {s.id: [p for p in workers if s.category_slug in p.trades] for s in services}
    owed: dict[int, int] = {}
    good = {p.user_id: rnd.uniform(0.55, 0.92) for p in workers}

    for n in range(days + 4):
        day = begin + timedelta(days=n)
        growth = min(1, 0.12 + 0.88 * (n / days) ** 2)
        weekend = 1.45 if day.weekday() >= 5 else 1
        festive = 1.1 if day.month == 10 else 1.15 if day.month in (4, 5) else 1

        if day <= today:
            for _ in range(round(rnd.gauss(3.4, 1.4) * growth * weekend)):
                joined = stored(min(at(day, rnd.uniform(8, 22)), now))
                user = User(phone=phone(), name=name(), created_at=joined)
                user.email = f"{user.name.lower().replace(' ', '.')}@example.com" if rnd.random() < 0.5 else ""
                area = rnd.choices(AREAS, [a[4] for a in AREAS])[0]
                db.add(user)
                db.flush()
                home = Address(user_id=user.id, label="Home", line=f"Flat {rnd.randint(1, 18)}0{rnd.randint(1, 8)}, Tower {rnd.choice('ABCDEF')}", area=area[0], pincode=area[1], lat=area[2] + rnd.uniform(-0.008, 0.008), lng=area[3] + rnd.uniform(-0.008, 0.008))
                db.add(home)
                customers.append((user, home))
            opened = rnd.sample(customers, min(len(customers), int(len(customers) * rnd.uniform(0.05, 0.09) * weekend)))
            db.add_all([Visit(day=day, visitor=str(uuid.UUID(int=u.id)), user_id=u.id) for u, _ in opened])
            db.add_all([Visit(day=day, visitor=str(uuid.UUID(int=rnd.getrandbits(128)))) for _ in range(int(rnd.uniform(6, 14) * growth * weekend))])

        for _ in range(max(0, round(rnd.gauss(13, 2.6) * growth * weekend * festive * (0.35 if day > today else 1)))):
            if not customers:
                break
            # People who booked before come back more often.
            user, home = max(rnd.sample(customers, min(3, len(customers))), key=lambda c: min(booked.get(c[0].id, 0), 4) + rnd.random() * 4)
            service = rnd.choices(services, [weight[s.id] * (1.8 if s.category_slug == "ac" and day.month in (4, 5, 6) else 1) for s in services])[0]
            slot = rnd.choices(SLOT_TIMES, HOURS)[0]
            visit = starts_at(day, slot)
            if visit < user.created_at.replace(tzinfo=timezone.utc) + timedelta(hours=1):
                continue
            made = max(visit - timedelta(hours=rnd.uniform(2, 40)), user.created_at.replace(tzinfo=timezone.utc))
            if made > now:
                made = now - timedelta(minutes=rnd.randint(5, 300))
            first = booked.get(user.id, 0) == 0
            qty = 2 if service.price < 400 and rnd.random() < 0.15 else 1
            offer = pick_offer(user, service, made, service.price * qty, first)
            bill = compute_bill(now_rules, service.price * qty, discount(db, offer, [(service.category_slug, service.price * qty)]) if offer else 0, False)
            b = Booking(
                code=f"DEMO-{seed}{len(taken) + sum(booked.values()):05d}"[:12], user_id=user.id, client_ref=f"demo-{seed}-{uuid.UUID(int=rnd.getrandbits(128))}", status="confirmed",
                history={"confirmed": made.astimezone(timezone.utc).isoformat(timespec="seconds")}, date=day, time=slot, contact_name=user.name, phone=user.phone,
                address=f"{home.line}, {home.area} {home.pincode}", area=f"{home.area} {home.pincode}", lat=home.lat, lng=home.lng,
                payment_method=rnd.choices(["later", "online"], [6, 4])[0], payment_status="due", coupon=offer and offer.code, coupon_discount=bill.coupon_discount,
                item_total=bill.item_total, visit_fee=bill.visit_fee, discount=bill.discount, tax=bill.tax, method_discount=0, total=bill.total,
                payout=partner_payout(now_rules, bill.item_total), start_otp=f"{rnd.randint(1000, 9999)}", created_at=stored(made), tip=0,
                items=[BookingItem(service_id=service.id, name=service.name, package=None, price=service.price, qty=qty)],
            )
            booked[user.id] = booked.get(user.id, 0) + 1
            if rnd.random() < 0.07:
                b.status, b.history = "cancelled", b.history | {"cancelled": min(visit, now).astimezone(timezone.utc).isoformat(timespec="seconds")}
                db.add(b)
                continue

            free = [p for p in skill[service.id] if (p.user_id, day, slot) not in taken and p.consented_at.replace(tzinfo=timezone.utc) < visit]
            if day >= today and visit > now and rnd.random() < 0.3:
                free = []
            if not free:
                if visit < now:
                    continue  # nobody was there to do it
                db.add(b)
                continue
            p = max(rnd.sample(free, min(3, len(free))), key=lambda w: good[w.user_id] + rnd.random() * 0.3)
            taken.add((p.user_id, day, slot))
            b.partner_id = p.user_id
            steps = [("assigned", made + timedelta(minutes=rnd.randint(2, 50))), ("on_the_way", visit - timedelta(minutes=rnd.randint(15, 40))),
                     ("in_progress", visit + timedelta(minutes=rnd.randint(-5, 15))), ("completed", visit + timedelta(minutes=rnd.randint(50, 130)))]
            b.status = "assigned"
            for step, when in steps:
                if when > now and step != "assigned":
                    break
                b.status = step
                b.history = b.history | {step: min(when, now).astimezone(timezone.utc).isoformat(timespec="seconds")}
            online = b.payment_method == "online"
            if online:
                b.payment_status = "paid"
            if b.status == "completed":
                b.completed_at = stored(steps[-1][1])
                if not online:
                    b.payment_status = "due" if rnd.random() < 0.02 else "collected"
                if online and rnd.random() < 0.14:
                    b.tip = rnd.choice([30, 50, 100])
                if rnd.random() < 0.62:
                    b.rating = 5 if rnd.random() < good[p.user_id] else rnd.choice([4, 4, 4, 3, 2])
                    b.review, b.review_tags = rnd.choice(REVIEWS), rnd.sample(["On time", "Thorough", "Polite", "Clean worker"], 2)
                    b.customer_rating = rnd.choice([4, 5, 5])
                owed[p.user_id] = owed.get(p.user_id, 0) + (b.total if b.payment_status == "collected" else 0) - b.payout - b.tip
            db.add(b)
            if online:
                db.flush()
                db.add(Payment(ref=f"demo-{b.id}", user_id=user.id, purpose="booking", booking_id=b.id, amount=b.total, status="paid", provider="demo", created_at=stored(made)))
                if b.status == "completed":
                    db.add(WalletEntry(user_id=user.id, amount=25, label=f"Cashback for paying {b.code} online", created_at=b.completed_at))
                    user.wallet = (user.wallet or 0) + 25

        # Every Monday, workers and Fixora settle up.
        if day.weekday() == 0 and day <= today:
            for who, amount in owed.items():
                if amount and rnd.random() < 0.85:
                    db.add(Settlement(partner_id=who, amount=amount, note=f"DEMO{day:%d%m%y}", created_at=stored(min(at(day, 9), now))))
                    owed[who] = 0

    # --- Memberships and messages

    for user, _ in rnd.sample(customers, min(len(customers), len(customers) // 11)):
        plan, amount, length = rnd.choice([("3m", 179, 91), ("12m", 499, 365)])
        bought = min(user.created_at + timedelta(days=rnd.randint(1, 60)), stored(now))
        user.plus_until = bought + timedelta(days=length)
        db.add(Payment(ref=f"demo-plus-{user.id}", user_id=user.id, purpose="plus", plan=plan, amount=amount, status="paid", provider="demo", created_at=bought))
    for i, (topic, message) in enumerate(TICKETS):
        who = workers[3].user_id if topic == "My money" else rnd.choice(customers)[0].id
        db.add(Ticket(user_id=who, topic=topic, message=message, created_at=stored(now - timedelta(hours=3 + 9 * i))))
    db.commit()


def add_staff(db: Session) -> None:
    """Two people who work for Fixora, and what they did. The website can be tried with their numbers too."""
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    sunita, farhan = User(phone=SUPPORT, name="Sunita"), User(phone=ACCOUNTS, name="Farhan")
    db.add_all([
        sunita, farhan,
        Staff(phone=SUPPORT, name="Sunita Rao", areas=["bookings", "customers", "support"], created_at=now - timedelta(days=70)),
        Staff(phone=ACCOUNTS, name="Farhan Ali", areas=["money", "workers"], created_at=now - timedelta(days=40)),
        Staff(phone="+916000000004", name="Karan Mehta", areas=["app"], off=True, created_at=now - timedelta(days=120)),
    ])
    db.flush()
    recent = db.scalars(select(Booking).where(Booking.status == "assigned").order_by(Booking.id.desc()).limit(4)).all()
    paid = db.execute(select(Settlement, Partner.name).join(Partner, Partner.user_id == Settlement.partner_id).where(Settlement.amount < 0).order_by(Settlement.id.desc()).limit(5)).all()
    changes = [(sunita, f"Gave {b.code} to {b.pro_name}", f"/bookings/{b.code}", 3 + 5 * i) for i, b in enumerate(recent)]
    changes += [(farhan, f"Paid ₹{-s.amount:,} to {name} ({s.note})", f"/workers/{s.partner_id}", 4 + 7 * i) for i, (s, name) in enumerate(paid)]
    for who, action, link, hours in sorted(changes, key=lambda c: -c[3]):
        db.add(AdminLog(admin_id=who.id, action=action, link=link, created_at=now - timedelta(hours=hours)))
    db.commit()


def main() -> None:
    import uvicorn

    from app.core.database import SessionLocal, engine
    from app.db.migrate import prepare_database
    from app.main import app

    assert engine.url.database == DEMO_DB.as_posix()  # never your own
    prepare_database(engine)
    print("Making a year of sample bookings...")
    with SessionLocal() as db:
        db.add(User(phone=ADMIN, name="Demo Admin"))
        fill(db)
        add_staff(db)
    print(f"Ready. In fixora-admin run: npm run demo   (log in with {ADMIN[3:]})")
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    DEMO_DB.unlink(missing_ok=True)
    main()
