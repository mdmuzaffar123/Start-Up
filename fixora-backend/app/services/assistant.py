"""The automatic assistant.

It looks for what someone wants in English, Hinglish or Hindi, then answers from what is true in
the database at that moment. It can also move and cancel bookings and pass messages to the team.
Free to run: there is no AI service behind it, so it only knows the subjects below, and offers to
ask the team about anything else.
"""
import re
from datetime import date, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.address import Address
from app.models.booking import CANCELLED, CHANGEABLE, Booking
from app.models.catalog import Category, Service
from app.models.payment import Payment
from app.models.user import User
from app.schemas.assistant import AnswerOut, AskIn, Button, Command
from app.services import bookings, coupons, payments, wallet
from app.services.offer import on_offer
from app.services.pricing import compute_bill, rules
from app.services.slots import IST, open_slots, starts_at
from app.services.support import open_ticket

GUARANTEE_DAYS = 30

# --- Words -------------------------------------------------------------------
# Each entry matches from the start of a word: "refund" also finds "refunded".
# With a ! at the end it has to be the whole word: "ac!" doesn't find "account".

DANGER = ("danger", "unsafe", "threat", "harass", "molest", "assault", "call police", "khatra", "aag lag", "on fire", "electric shock", "खतरा", "आग")
HUMAN = ("human", "agent", "support", "real person", "someone real", "customer care", "complain", "shikayat", "insaan", "talk to", "speak to", "baat karni", "शिकायत", "इंसान")
CANCEL = ("cancel", "radd", "nahi chahiye", "nahin chahiye", "रद्द", "कैंसल", "कैंसिल")
REFUND = ("refund", "money back", "paisa wapas", "paise wapas", "paisa vapas", "paise vapas", "रिफंड", "पैसा वापस", "पैसे वापस")
MOVE = ("reschedul", "postpone", "prepone", "change the time", "change time", "change my booking", "change the date", "change date", "another time", "different time", "shift", "move!", "moving", "time badal", "time change", "date badal", "समय बदल", "टाइम बदल")
TRACK = ("where", "track", "kaha", "kidhar", "kab aa", "kab tak", "late!", "delay", "eta!", "how long until", "how far", "arriv", "reach", "status", "update", "on the way", "not come", "nahi aaya", "nahin aaya", "कहाँ", "कहां", "कब", "नहीं आया")
MINE = ("my booking", "my professional", "my order", "meri booking", "mera booking", "booking", "professional", "बुकिंग")
START_CODE = ("otp", "start code", "code for", "ओटीपी")
INVOICE = ("invoice", "receipt", "gst", "bill", "बिल")
WALLET = ("wallet", "balance", "add money", "cashback", "वॉलेट")
OFFER = ("coupon", "offer", "discount", "promo!", "sasta", "ऑफर", "छूट")
PLUS = ("plus!", "member", "subscription")
REFER = ("refer", "invite", "friend")
PAY = ("pay", "upi!", "card!", "cash!", "bhugtan", "पेमेंट", "भुगतान")
ADDRESS = ("address", "location", "pata badal", "पता")
AGAIN = ("guarantee", "warranty", "again", "still not", "not fixed", "came back", "dobara", "phir se", "वारंटी", "फिर से", "दोबारा")
JOIN = ("work with", "job with", "become a", "register as", "join as", "kaam chahiye", "naukri")
PRICE = ("price", "cost", "rate!", "rates!", "charge", "how much", "kitna", "kitne", "book!", "need", "want", "chahiye", "karwana", "karana", "कितना", "कितने", "चाहिए")
HELLO = ("hi!", "hello", "hey!", "namaste", "namaskar", "good morning", "good evening", "नमस्ते")
THANKS = ("thank", "thanks", "dhanyavad", "shukriya", "great!", "धन्यवाद", "शुक्रिया")
YES = ("yes!", "yeah!", "yep!", "ok!", "okay!", "sure!", "haan!", "han!", "haa!", "ha!", "confirm", "do it", "kar do", "हाँ", "हां")
NO = ("no!", "nope!", "don't", "dont!", "nahi", "mat!", "keep", "leave it", "rehne do", "नहीं")

SERVICE_WORDS = {
    "ac-service": ("ac!", "a/c", "aircon", "air con", "cooling", "gas refill", "एसी"),
    "tap-leak": ("tap!", "taps!", "leak", "pipe", "nal!", "drip", "plumb", "नल", "पाइप"),
    "sofa": ("sofa", "couch", "सोफा"),
    "kitchen": ("kitchen", "chimney", "rasoi", "किचन", "रसोई"),
    "bathroom": ("bathroom", "toilet", "washroom", "बाथरूम"),
    "deep-2bhk": ("deep clean", "house clean", "home clean", "full clean", "bhk", "ghar ki safai"),
    "bath-fitting": ("shower", "new tap", "faucet"),
    "drain-block": ("drain", "blocked", "blockage", "choke", "clog"),
    "switch-socket": ("switch", "socket", "plug point"),
    "fan-install": ("fan!", "fans!", "pankha", "पंखा"),
    "light-install": ("light!", "lights!", "bulb", "lamp!"),
    "washing-machine": ("washing machine", "वॉशिंग मशीन"),
    "fridge": ("fridge", "refrigerator", "फ्रिज"),
    "furniture-assembly": ("assemble", "assembly"),
    "drill-hang": ("drill", "hang!"),
    "wood-polish": ("polish",),
    "room-painting": ("paint", "पेंट"),
    "wall-touchup": ("touch-up", "touch up", "touchup"),
    "waterproofing": ("waterproof", "seepage", "damp"),
    "general-pest": ("cockroach", "ants!", "कॉकरोच"),
    "mosquito": ("mosquito", "bed bug", "bedbug", "machhar"),
    "facial": ("facial", "cleanup"),
    "blow-dry": ("blow dry", "blow-dry", "hair styl"),
    "manicure": ("manicure", "pedicure", "nails"),
    "party-makeup": ("makeup", "make up", "make-up"),
    "mens-grooming": ("haircut", "beard", "shave"),
    "massage": ("massage", "maalish"),
}
CATEGORY_WORDS = {
    "cleaning": ("clean", "safai", "सफाई"),
    "plumbing": ("plumb", "water", "paani", "प्लंबर"),
    "electrician": ("electric", "switch", "fan!", "fans!", "light", "wiring", "bijli", "mcb!", "बिजली", "पंखा"),
    "ac": ("fridge", "refrigerator", "washing machine", "microwave", "geyser", "appliance", "फ्रिज"),
    "carpenter": ("carpenter", "furniture", "door!", "doors!", "wood", "cupboard", "almirah", "बढ़ई"),
    "painting": ("paint", "wall!", "walls!", "पेंट"),
    "pest": ("pest", "cockroach", "termite", "bed bug", "bedbug", "mosquito", "deemak", "कॉकरोच"),
    "salon": ("salon", "haircut", "facial", "waxing", "beauty", "parlour", "सैलून"),
}

DAYS = (
    ("mon!", "monday", "somvar", "सोम"), ("tue!", "tuesday", "mangalvar", "मंगल"), ("wed!", "wednesday", "budhvar", "बुध"),
    ("thu!", "thursday", "guruvar", "गुरु"), ("fri!", "friday", "shukravar", "शुक्र"), ("sat!", "saturday", "shanivar", "शनि"),
    ("sun!", "sunday", "ravivar", "itvar", "रवि"),
)
MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()


def _says(q: str, words: tuple[str, ...]) -> bool:
    return any(re.search(rf"(?<!\w){re.escape(w.removesuffix('!'))}" + (r"(?!\w)" if w.endswith("!") else ""), q) for w in words)


# --- Dates and times ------------------------------------------------------------


def _day(d: date) -> str:
    """"tomorrow (2 Jan)" or "Sat, 3 Jan", to fit inside a sentence."""
    near = {0: "today", 1: "tomorrow"}.get((d - datetime.now(IST).date()).days)
    return f"{near} ({d.day} {d:%b})" if near else f"{d:%a}, {d.day} {d:%b}"


def _clock(time: str) -> str:
    hour, minute = map(int, time.split(":"))
    return f"{hour % 12 or 12}:{minute:02d} {'AM' if hour < 12 else 'PM'}"


def _when(b: Booking) -> str:
    return f"{_day(b.date)} at {_clock(b.time)}"


def _since(b: Booking, status: str) -> str:
    at = datetime.fromisoformat(b.history[status]).astimezone(IST)
    clock = _clock(f"{at:%H:%M}")
    return f"at {clock}" if at.date() == datetime.now(IST).date() else f"on {at.day} {at:%b}, {clock}"


def _find_day(q: str) -> date | None:
    today = datetime.now(IST).date()
    if _says(q, ("day after tomorrow", "parso", "परसों")):
        return today + timedelta(days=2)
    if _says(q, ("tomorrow", "tmrw", "kal!", "कल")):
        return today + timedelta(days=1)
    if _says(q, ("today", "aaj!", "आज")):
        return today
    if m := re.search(rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)?\s+({'|'.join(MONTHS)})", q):
        for year in (today.year, today.year + 1):
            try:
                day = date(year, MONTHS.index(m[2]) + 1, int(m[1]))
            except ValueError:
                return None
            if day >= today:
                return day
    for i, names in enumerate(DAYS):
        if _says(q, names):
            return today + timedelta(days=(i - today.weekday()) % 7)
    return None


def _find_time(q: str, bare: bool = False) -> str | None:
    """"3" means 3 PM: nobody visits at night. `bare` also accepts a number by itself."""
    m = re.search(r"(?<![\d-])(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|o'clock|बजे)", q) or re.search(r"(?<!\w)at (\d{1,2})(?::(\d{2}))?()(?!\d)", q)
    if not m and bare:
        m = re.search(r"^\s*(\d{1,2})(?::(\d{2}))?()\s*$", q)
    if not m or int(m[1]) > 23 or int(m[2] or 0) > 59:
        return None
    hour = int(m[1])
    if hour < 12 and (m[3] == "pm" or m[3] != "am" and hour < 8):
        hour += 12
    return f"{hour:02d}:{m[2] or '00'}"


# --- Bookings ---------------------------------------------------------------------


def _title(b: Booking) -> str:
    more = len(b.items) - 1
    return b.items[0].name + (f" + {more} more" if more else "")


def _first(name: str | None) -> str:
    return (name or "").split(" ")[0]


def _all(db: Session, user: User) -> list[Booking]:
    q = select(Booking).where(Booking.user_id == user.id).order_by(Booking.date.desc(), Booking.time.desc(), Booking.id.desc())
    return list(db.scalars(q.limit(100)))


def _upcoming(mine: list[Booking]) -> list[Booking]:
    """What is under way first, then the soonest."""
    rank = {"in_progress": 0, "on_the_way": 0}
    todo = [b for b in mine if b.status not in ("completed", CANCELLED)]
    return sorted(todo, key=lambda b: (rank.get(b.status, 1), b.date, b.time))


def _track(b: Booking) -> Button:
    return Button(label="Open live tracking" if b.status == "on_the_way" else "Open booking", href=f"/track?code={b.code}")


def _change_buttons(b: Booking) -> list[Button]:
    if b.status not in CHANGEABLE:
        return []
    return [
        Button(label="Change the time", command=Command(name="move", code=b.code)),
        Button(label="Cancel booking", command=Command(name="cancel", code=b.code)),
    ]


def _status(b: Booking) -> AnswerOut:
    """Where this booking is right now."""
    pro, what = _first(b.pro_name), _title(b)
    call = [Button(label=f"Call {pro}", href=f"tel:{b.pro_phone}")] if b.pro_phone else []
    tell = Button(label="Tell the team", command=Command(name="tell_team", code=b.code, topic="Booking & reschedule"))
    late = int((datetime.now(IST) - starts_at(b.date, b.time)).total_seconds() // 60)

    if b.status == "completed":
        rate = "Rate the visit" if not b.rating else "Get the invoice"
        return AnswerOut(text=f"{what} was finished {_since(b, 'completed')}.", buttons=[Button(label=rate, href=f"/rate?code={b.code}")])
    if b.status == CANCELLED:
        return AnswerOut(text=f"{what} ({b.code}) was cancelled {_since(b, CANCELLED)}.", buttons=[Button(label="Browse services", href="/(tabs)")])
    if b.status == "in_progress":
        return AnswerOut(text=f"{pro} started work on {what} {_since(b, 'in_progress')}.", buttons=[_track(b), *call])
    if b.status == "on_the_way":
        spot = b.pro_location
        if spot and spot["distance_km"] is not None:
            where = f"{pro} is {spot['distance_km']} km away, about {spot['eta_minutes']} min."
        else:
            where = f"{pro} set off {_since(b, 'on_the_way')}. Their phone isn't sharing its position right now, so call them if you need the exact time."
        return AnswerOut(text=f"{where} They're coming for {what}. Share your start code, {b.start_otp}, only when they are at your door.", buttons=[_track(b), *call])
    if b.status == "assigned":
        if late >= 15:
            return AnswerOut(text=f"I'm sorry, {pro} should have been with you at {_clock(b.time)} and hasn't set off yet. Call them, or I can tell our team or change the time.", buttons=[*call, tell, *_change_buttons(b)])
        return AnswerOut(text=f"{pro} has accepted {what} for {_when(b)}. You can follow them on the map once they set off.", buttons=[_track(b), *call, *_change_buttons(b)])
    if late >= 0:
        return AnswerOut(text=f"I'm sorry, nobody has accepted {what} yet and its start time, {_when(b)}, has passed. Pick a new time and we'll look again, or cancel for free.", buttons=[*_change_buttons(b), tell])
    return AnswerOut(text=f"{what} is booked for {_when(b)}. We're still finding a professional, and you'll get a notification when someone accepts.", buttons=[_track(b), *_change_buttons(b)])


def _choose(options: list[Booking], question: str, command: str) -> AnswerOut:
    return AnswerOut(text=question, buttons=[
        Button(label=f"{_title(b)} · {_when(b)}", command=Command(name=command, code=b.code)) for b in options[:5]
    ])


NO_BOOKING = "You don't have an upcoming booking."
BROWSE = Button(label="Browse services", href="/(tabs)")


def _for_change(db: Session, user: User, code: str | None, command: str, verb: str) -> Booking | AnswerOut:
    """The booking to change, or what to say if it isn't clear or isn't possible."""
    upcoming = _upcoming(_all(db, user))
    if code:
        upcoming = [b for b in upcoming if b.code == code]
    can = [b for b in upcoming if b.status in CHANGEABLE]
    if len(can) == 1:
        return can[0]
    if can:
        return _choose(can, f"Which booking do you want to {verb}?", command)
    if upcoming:
        b = upcoming[0]
        doing = "is already on the way" if b.status == "on_the_way" else "has already started"
        return AnswerOut(text=f"{_first(b.pro_name)} {doing}, so {_title(b)} can't be changed any more. Our team can still help.", buttons=[
            Button(label="Tell the team", command=Command(name="tell_team", code=b.code, topic="Booking & reschedule")), _track(b)])
    return AnswerOut(text=NO_BOOKING, buttons=[BROWSE])


def _move(db: Session, user: User, code: str | None, day: date | None, time: str | None) -> AnswerOut:
    b = _for_change(db, user, code, "move", "move")
    if isinstance(b, AnswerOut):
        return b
    free = open_slots()
    if day in free and time in free[day]:
        return AnswerOut(
            text=f"Move {_title(b)} from {_when(b)} to {_day(day)} at {_clock(time)}?", expecting=Command(name="move_to", code=b.code, date=day, time=time),
            buttons=[Button(label="Yes, move it", command=Command(name="move_to", code=b.code, date=day, time=time)), Button(label="No, keep it", command=Command(name="keep", code=b.code))],
        )
    if day in free:
        gone = f"{_clock(time)} isn't free. " if time else ""
        return AnswerOut(text=f"{gone}Pick a time for {_day(day)}.", expecting=Command(name="move", code=b.code, date=day), buttons=[
            Button(label=_clock(t), command=Command(name="move_to", code=b.code, date=day, time=t)) for t in free[day]])
    gone = f"There are no free times for {_day(day)}. " if day else ""
    again = f" {_first(b.pro_name)} agreed to the current time, so we'd look for a professional again." if b.partner_id else ""
    return AnswerOut(text=f"{gone}{_title(b)} is set for {_when(b)}. Which day suits you? Moving is free.{again}", expecting=Command(name="move", code=b.code, time=time), buttons=[
        Button(label=_day(d)[0].upper() + _day(d)[1:], command=Command(name="move", code=b.code, date=d, time=time)) for d in free])


def _ask_cancel(db: Session, user: User, code: str | None) -> AnswerOut:
    b = _for_change(db, user, code, "cancel", "cancel")
    if isinstance(b, AnswerOut):
        return b
    money = " You haven't paid, so there is nothing to refund."
    if b.payment_status == "paid":
        money = f" ₹{b.total:,} goes back to your wallet straight away." if b.payment_method == "wallet" else f" ₹{b.total:,} goes back the way you paid, usually in 5 to 7 days."
    return AnswerOut(text=f"Cancel {_title(b)}, booked for {_when(b)}? It's free.{money}", expecting=Command(name="cancel_yes", code=b.code), buttons=[
        Button(label="Yes, cancel it", command=Command(name="cancel_yes", code=b.code)),
        Button(label="Change the time instead", command=Command(name="move", code=b.code)),
        Button(label="Keep my booking", command=Command(name="keep", code=b.code)),
    ])


def _tell_team(db: Session, user: User, text: str | None, topic: str | None, code: str | None) -> AnswerOut:
    if not text or len(text.strip()) < 5:
        return AnswerOut(text="Tell me what happened, in one message, and I'll send it to our team.", expecting=Command(name="tell_team", topic=topic, code=code))
    open_ticket(db, user, topic or "Something else", text.strip(), code)
    return AnswerOut(text="Sent to our team. A person will answer in the app, and you'll get a notification.", changed=True, buttons=[Button(label="See my requests", href="/support")])


def _do(db: Session, user: User | None, c: Command) -> AnswerOut:
    if c.name == "hello":
        return _hello(db, user)
    if not user:
        return LOG_IN
    if c.name == "move":
        return _move(db, user, c.code, c.date, c.time)
    if c.name == "cancel":
        return _ask_cancel(db, user, c.code)
    if c.name == "tell_team":
        return _tell_team(db, user, c.text, c.topic, c.code)
    b = db.scalars(select(Booking).where(Booking.code == c.code, Booking.user_id == user.id)).first()
    if not b:
        return AnswerOut(text="I can't find that booking.", buttons=[Button(label="My bookings", href="/(tabs)/bookings")])
    if c.name == "move_to" and c.date and c.time:
        bookings.reschedule(db, b, c.date, c.time)
        return AnswerOut(text=f"Done. {_title(b)} is now set for {_when(b)}. You'll get a notification when a professional accepts.", changed=True, buttons=[_track(b)])
    if c.name == "cancel_yes":
        paid = b.payment_status == "paid"
        bookings.cancel(db, b)
        money = "" if not paid else f" ₹{b.total:,} is back in your wallet." if b.payment_method == "wallet" else f" ₹{b.total:,} goes back the way you paid, usually in 5 to 7 days."
        return AnswerOut(text=f"Cancelled. {_title(b)} won't go ahead.{money}", changed=True, buttons=[BROWSE])
    if c.name == "keep":
        return AnswerOut(text=f"No change made. {_title(b)} is still set for {_when(b)}.")
    return _status(b)


# --- Answers ------------------------------------------------------------------------

LOG_IN = AnswerOut(text="Log in first, so I can look at your bookings.", buttons=[Button(label="Log in", href="/login")])


def _hello(db: Session, user: User | None) -> AnswerOut:
    hi = f"Hi{' ' + _first(user.name) if user and user.name else ''} 👋"
    if user and (upcoming := _upcoming(_all(db, user))):
        now = _status(upcoming[0])
        return AnswerOut(text=f"{hi} {now.text}", buttons=now.buttons)
    return AnswerOut(text=f"{hi} Ask me about prices, bookings, payments or refunds. What do you need?", buttons=[
        BROWSE, Button(label="Fixora Plus", href="/(tabs)/plus"), Button(label="Talk to our team", command=Command(name="tell_team"))])


def _services(db: Session, user: User | None, q: str) -> AnswerOut | None:
    everything = list(db.scalars(select(Service).where(on_offer()).order_by(Service.sort)))
    found = [s for s in everything if _says(q, SERVICE_WORDS.get(s.id) or (s.name.lower(),))]
    # A category added on the admin website goes by its name.
    offered = db.scalars(select(Category).where(Category.hidden.is_(False)).order_by(Category.sort))
    slugs = [c.slug for c in offered if _says(q, CATEGORY_WORDS.get(c.slug) or (c.label.lower(),))]
    if not found:
        found = [s for s in everything if s.category_slug in slugs and s.id != "ac-service"]
    if len(found) == 1:
        s = found[0]
        plus = bool(user and user.is_plus)
        now = rules(db)
        bill = compute_bill(now, s.price, 0, plus)
        fee = "no visit fee with Plus" if plus else f"₹{now.visit_fee} visit fee" if now.visit_fee else "no visit fee"
        return AnswerOut(
            text=f"{s.name}: ₹{s.price:,}, and it takes {s.duration_label}. You'd pay ₹{bill.total:,} in all ({fee}{', GST included' if now.gst_percent else ''}). It covers: {'; '.join(s.included)}.",
            buttons=[Button(label="Book this", href=f"/service/{s.id}")],
        )
    if found:
        return AnswerOut(text="These should help. Tap one to see what's included.", buttons=[
            Button(label=f"{s.name} · ₹{s.price:,}", href=f"/service/{s.id}") for s in found[:4]])
    if slugs:
        name = db.get(Category, slugs[0]).label
        return AnswerOut(text=f"We don't have {name} visits to book in the app yet. Shall I tell our team what you need?", buttons=[
            Button(label="Tell the team", command=Command(name="tell_team", topic="Something else")), BROWSE])
    return None


def _refund(db: Session, user: User, mine: list[Booking]) -> AnswerOut:
    refunded = next((b for b in mine if b.payment_status == "refunded"), None)
    if refunded:
        p = db.scalars(select(Payment).where(Payment.booking_id == refunded.id, Payment.purpose == "booking", Payment.status.in_(("refund_due", "refunded")))).first()
        amount = f"₹{refunded.total:,} for {_title(refunded)} ({refunded.code})"
        if p and p.provider == "wallet":
            return AnswerOut(text=f"{amount} is back in your Fixora wallet. Your balance is ₹{user.wallet:,}.", buttons=[Button(label="Open wallet", href="/wallet")])
        if p and p.status == "refund_due":
            return AnswerOut(text=f"{amount} is still being sent back. I can ask our team to check on it.", buttons=[Button(label="Ask the team", command=Command(name="tell_team", code=refunded.code, topic="Payments & refunds", text=f"Please check my refund for {refunded.code}."))])
        return AnswerOut(text=f"{amount} was sent back the way you paid. Banks usually take 5 to 7 working days.", buttons=[Button(label="It hasn't arrived", command=Command(name="tell_team", code=refunded.code, topic="Payments & refunds"))])
    paid = next((b for b in _upcoming(mine) if b.payment_status == "paid" and b.status in CHANGEABLE), None)
    if paid:
        return AnswerOut(text=f"You've paid ₹{paid.total:,} for {_title(paid)}. If you cancel it before the professional sets off, you get all of it back.", buttons=[Button(label="Cancel booking", command=Command(name="cancel", code=paid.code))])
    return AnswerOut(text="I can't see a refund on your account. If you're expecting one, tell our team.", buttons=[Button(label="Tell the team", command=Command(name="tell_team", topic="Payments & refunds"))])


def _payment(user: User | None, mine: list[Booking]) -> AnswerOut:
    due = next((b for b in _upcoming(mine) if b.payment_status == "due"), None)
    online = "online by UPI, card or net banking, " if payments.provider() else ""
    how = f"You can pay {online}from your wallet, or after the work is done."
    if due:
        return AnswerOut(text=f"₹{due.total:,} is due for {_title(due)}. {how}", buttons=[Button(label=f"Pay ₹{due.total:,}", href=f"/track?code={due.code}")])
    return AnswerOut(text=f"Nothing is due on your account. {how}" if user else how)


def _guarantee(mine: list[Booking]) -> AnswerOut:
    rule = f"If the same problem comes back within {GUARANTEE_DAYS} days, the repeat visit is free."
    since = datetime.now(IST).date() - timedelta(days=GUARANTEE_DAYS)
    recent = next((b for b in mine if b.status == "completed" and b.date >= since), None)
    if recent:
        return AnswerOut(text=f"I'm sorry about that. {rule} Is it about {_title(recent)} on {recent.date.day} {recent.date:%b}?", buttons=[
            Button(label="Yes, ask for a free visit", command=Command(name="tell_team", code=recent.code, topic="Warranty claim"))])
    return AnswerOut(text=f"{rule} I can't see a finished visit in that time on your account.", buttons=[Button(label="Tell the team", command=Command(name="tell_team", topic="Warranty claim"))])


def _general(db: Session, user: User | None, q: str, mine: list[Booking]) -> AnswerOut | None:
    """Things that are the same for everyone, so no login is needed."""
    now = rules(db)
    if _says(q, OFFER):
        labels = dict(db.execute(select(Category.slug, Category.label)).all())
        found = [f"{c.code}: {coupons.title(c, labels)}" + (f" ({d[0].lower()}{d[1:]})" if (d := coupons.detail(c)) else "") for c in coupons.usable(db, user)[:3]]
        offers = f"You can use {'; '.join(found)}. Add it in your cart." if found else "There is no coupon for you right now."
        return AnswerOut(text=f"{offers} Fixora Plus members get {now.plus_percent}% off every booking.", buttons=[BROWSE, Button(label="See Plus", href="/(tabs)/plus")])
    if _says(q, PLUS):
        if user and user.is_plus:
            return AnswerOut(text=f"You're a Plus member until {user.plus_until.day} {user.plus_until:%b %Y}: no visit fee and {now.plus_percent}% off every booking.", buttons=[Button(label="Open Plus", href="/(tabs)/plus")])
        price = payments.plus_price(db, "12m")
        return AnswerOut(text=f"Plus is ₹{price} a year: no visit fee and {now.plus_percent}% off every booking. It never renews by itself.", buttons=[Button(label="See Plus", href="/(tabs)/plus")])
    if _says(q, REFER):
        return AnswerOut(text=f"Share your code. When your friend's first job is finished, you both get ₹{now.referral_reward} in your wallet.", buttons=[Button(label="Invite a friend", href="/refer")])
    if _says(q, JOIN):
        return AnswerOut(text="You can register as a professional in the app. Our team checks your ID before your first job.", buttons=[Button(label="Join as a professional", href="/partner")])
    return None


def _answer(db: Session, user: User | None, message: str) -> AnswerOut:
    q = f" {message.lower()} "
    mine = _all(db, user) if user else []
    named = re.search(r"fix-[2-9a-z]{6}", q)
    code = named[0].upper() if named else None

    if _says(q, DANGER) or (_says(q, ("gas leak",)) and not _says(q, ("ac!",))):
        return AnswerOut(text="If anyone is in danger, call 112 now. Then tell me what happened and I'll send it to our team.", buttons=[
            Button(label="Call 112", href="tel:112"), Button(label="Tell the team", command=Command(name="tell_team", topic="Professional’s conduct"))])
    if _says(q, HUMAN):
        return _tell_team(db, user, None, None, code) if user else LOG_IN
    if _says(q, REFUND):
        return _refund(db, user, mine) if user else LOG_IN
    if _says(q, CANCEL):
        if _says(q, ("charge", "fee", "policy", "free")):
            return AnswerOut(text="Cancelling is free until your professional sets off, and you get back anything you paid.")
        return _ask_cancel(db, user, code) if user else LOG_IN
    if _says(q, MOVE):
        return _move(db, user, code, _find_day(q), _find_time(q)) if user else LOG_IN
    if _says(q, AGAIN) and "book" not in q:
        return _guarantee(mine) if user else LOG_IN

    services = _services(db, user, q)
    upcoming = _upcoming(mine)
    about_booking = code or _says(q, TRACK)
    if about_booking and (upcoming or not services):
        if not user:
            return LOG_IN
        b = next((b for b in mine if b.code == code), None) if code else upcoming[0] if upcoming else None
        return _status(b) if b else AnswerOut(text=NO_BOOKING, buttons=[BROWSE])
    if services and _says(q, PRICE):
        return services
    if answer := _general(db, user, q, mine):
        return answer
    if _says(q, START_CODE):
        if not user:
            return LOG_IN
        b = next((b for b in upcoming if b.status in ("assigned", "on_the_way")), None)
        return AnswerOut(text=f"Your start code for {_title(b)} is {b.start_otp}. Share it only when {_first(b.pro_name)} is at your door.", buttons=[_track(b)]) if b else AnswerOut(text="You'll get a 4-digit start code once a professional accepts your booking. Never share your login code with anyone.")
    if _says(q, INVOICE) and not _says(q, PAY):
        done = next((b for b in mine if b.status == "completed"), None)
        return AnswerOut(text=f"Here is your latest finished visit: {_title(done)}. You can download its invoice there.", buttons=[Button(label="Get the invoice", href=f"/rate?code={done.code}")]) if done else AnswerOut(text="You can download an invoice once a visit is finished.")
    if _says(q, WALLET):
        return AnswerOut(text=f"Your wallet has ₹{user.wallet:,}. Use it for bookings, tips and Plus.", buttons=[Button(label="Open wallet", href="/wallet")]) if user else LOG_IN
    if services:
        return services
    if _says(q, PAY):
        return _payment(user, mine)
    if _says(q, ADDRESS):
        if not user:
            return LOG_IN
        a = db.scalars(select(Address).where(Address.user_id == user.id, Address.is_default)).first()
        now = f"New bookings go to {a.label}: {a.line}, {a.area} {a.pincode}." if a else "You haven't added an address yet."
        return AnswerOut(text=now, buttons=[Button(label="Change address" if a else "Add address", href="/location")])
    if _says(q, MINE):
        if not user:
            return LOG_IN
        return _status(upcoming[0]) if upcoming else AnswerOut(text=NO_BOOKING, buttons=[BROWSE, Button(label="Past bookings", href="/(tabs)/bookings")])
    if _says(q, THANKS):
        return AnswerOut(text="Happy to help. Message me any time.")
    if _says(q, HELLO):
        return _hello(db, user)
    if not user:
        return AnswerOut(text="I can help with services, prices, bookings, payments and refunds. For anything else, log in and I'll pass your question to our team.", buttons=[BROWSE, Button(label="Log in", href="/login")])
    return AnswerOut(text="I don't know the answer to that one. Shall I send your question to our team? A person will reply in the app.", buttons=[
        Button(label="Yes, send it", command=Command(name="tell_team", text=message)), Button(label="Common questions", href="/support")])


def _continue(db: Session, user: User, message: str, e: Command) -> AnswerOut | None:
    """The typed message as an answer to what the assistant just asked, if it is one."""
    q = f" {message.lower()} "
    short = len(q.split()) <= 4  # "ok" is a yes; "ok but what about my refund" isn't
    if e.name == "tell_team":
        if short and _says(q, NO):
            return AnswerOut(text="Okay, I haven't sent anything.")
        return _tell_team(db, user, message, e.topic, e.code)
    if e.name in ("cancel_yes", "move_to") and short:
        if _says(q, NO):
            return _do(db, user, Command(name="keep", code=e.code))
        if _says(q, YES):
            return _do(db, user, e)
    if e.name in ("move", "move_to"):
        day, time = _find_day(q), _find_time(q, bare=e.date is not None)
        if day or time:
            return _move(db, user, e.code, day or e.date, time or e.time)
    return None


def respond(db: Session, user: User | None, body: AskIn) -> AnswerOut:
    try:
        if body.command:
            return _do(db, user, body.command)
        if user and body.expecting and (answer := _continue(db, user, body.message, body.expecting)):
            return answer
        return _answer(db, user, body.message)
    except HTTPException as e:  # someone else changed it first, or the slot has just gone
        return AnswerOut(text=e.detail, changed=True, buttons=[Button(label="My bookings", href="/(tabs)/bookings")] if user else [])
