"""Seed the catalog with the app's exact data so the API is a drop-in for the
app's former local `src/data/catalog.ts`."""
from sqlalchemy import Connection, select
from sqlalchemy.orm import Session

from app.db.seed_home import FIRST_COUPON, HOME
from app.models.catalog import Category, Service
from app.models.coupon import Coupon
from app.models.home import HomeSection

CATEGORIES = [
    ("cleaning", "Cleaning", "broom", "clean", 1),
    ("plumbing", "Plumbing", "tap", "plumb", 2),
    ("electrician", "Electrician", "bolt", "elec", 3),
    ("ac", "AC & appliance", "ac", "ac", 4),
    ("carpenter", "Carpenter", "hammer", "carp", 5),
    ("painting", "Painting", "roller", "paint", 6),
    ("pest", "Pest control", "bug", "pest", 7),
    ("salon", "Salon at home", "scissors", "salon", 8),
]


def _new(id: str, category: str, name: str, meta: str, price: int, icon: str, tint: str, duration: str, included: list[str], strike: int | None = None) -> dict:
    return dict(id=id, category_slug=category, name=name, meta=meta, price=price, strike=strike, rating=0, reviews="",
                icon=icon, tint=tint, duration_label=duration, popular=False, included=included, packages=[])


SERVICES = [
    dict(id="deep-2bhk", category_slug="cleaning", name="Deep cleaning — 2 BHK",
         meta="4–5 hrs · 2 professionals · machine wash", price=2499, strike=3200,
         rating=4.84, reviews="12.6k", icon="broom", tint="clean", duration_label="4–5 hrs", popular=True,
         included=["Floor, skirting and corner scrubbing in every room",
                   "Bathroom hard-water and tile descaling, 2 bathrooms",
                   "Kitchen slab, cabinet fronts and sink degrease",
                   "Balcony, window grills and reachable glass",
                   "Fan, switchboard and light-fitting dusting"],
         packages=[{"name": "Standard deep clean", "desc": "Dry + wet mopping, bathrooms, kitchen, balconies. 2 professionals.", "price": 2499},
                   {"name": "Premium + sofa shampoo", "desc": "Everything in Standard plus 5-seater sofa shampoo and chimney degrease.", "price": 3399}]),
    dict(id="bathroom", category_slug="cleaning", name="Bathroom deep clean",
         meta="60–75 min · per bathroom · hard-water scrub", price=499, strike=None,
         rating=4.78, reviews="9.2k", icon="broom", tint="pest", duration_label="60–75 min", popular=True,
         included=["Floor, wall tile and grout descaling", "WC, washbasin and fittings sanitised", "Exhaust fan and mirror polish"],
         packages=[]),
    dict(id="sofa", category_slug="cleaning", name="Sofa shampoo — 5 seater",
         meta="90 min · foam + vacuum extraction", price=1099, strike=None,
         rating=4.69, reviews="3.8k", icon="sofa", tint="carp", duration_label="90 min", popular=True,
         included=["Foam shampoo of all seats and cushions", "Vacuum extraction of dirt and mites", "Fabric-safe deodorise"],
         packages=[]),
    dict(id="kitchen", category_slug="cleaning", name="Kitchen + chimney degrease",
         meta="2–3 hrs · includes chimney filter wash", price=1349, strike=None,
         rating=4.74, reviews="6.1k", icon="ac", tint="ac", duration_label="2–3 hrs", popular=True,
         included=["Platform, tiles and cabinet degrease", "Chimney filter and hood wash", "Sink and drain descale"],
         packages=[]),
    dict(id="ac-service", category_slug="ac", name="AC service & gas refill",
         meta="60–90 min · per unit · jet wash", price=599, strike=None,
         rating=4.79, reviews="8.1k", icon="ac", tint="ac", duration_label="60–90 min", popular=True,
         included=["Filter and coil jet wash", "Gas pressure check and top-up", "Drainage and cooling test"],
         packages=[]),
    dict(id="tap-leak", category_slug="plumbing", name="Tap & pipe leak repair",
         meta="30–60 min · parts billed at MRP", price=249, strike=None,
         rating=4.71, reviews="5.4k", icon="tap", tint="plumb", duration_label="30–60 min", popular=True,
         included=["Leak diagnosis and sealing", "Washer / cartridge replacement", "Post-fix pressure test"],
         packages=[]),
    # No ratings yet: a rating of 0 shows as "New" in the app.
    _new("bath-fitting", "plumbing", "Tap & shower fitting", "30–45 min · bring your own fitting", 199, "tap", "plumb", "30–45 min",
         ["Old fitting removed", "New tap, shower or health faucet fitted", "Leak check before we leave"]),
    _new("drain-block", "plumbing", "Blocked drain cleaning", "45–60 min · sink, basin or floor drain", 349, "tap", "plumb", "45–60 min",
         ["Blockage found and cleared", "Drain flushed with hot water", "Smell and flow check"]),
    _new("switch-socket", "electrician", "Switch & socket repair", "30 min · parts billed at MRP", 149, "bolt", "elec", "30 min",
         ["One switch, socket or regulator repaired or replaced", "Loose wiring tightened", "Safety check with a tester"]),
    _new("fan-install", "electrician", "Fan installation or repair", "45 min · ceiling, wall or exhaust fan", 249, "bolt", "elec", "45 min",
         ["Fan fitted or repaired", "Regulator and wiring check", "Wobble and noise test"]),
    _new("light-install", "electrician", "Light & decoration fitting", "30–60 min · lamps, strips and string lights", 199, "bolt", "elec", "30–60 min",
         ["Up to 3 lights or one string fitted", "Neat, hidden wiring where possible", "Switch and safety check"]),
    _new("washing-machine", "ac", "Washing machine repair", "60 min · parts billed at MRP", 299, "ac", "ac", "60 min",
         ["Full check-up by a technician", "Small fixes during the visit", "Clear quote before any part is changed"]),
    _new("fridge", "ac", "Fridge check-up & repair", "60 min · parts billed at MRP", 299, "ac", "ac", "60 min",
         ["Cooling, gas and door seal check", "Small fixes during the visit", "Clear quote before any part is changed"]),
    _new("furniture-assembly", "carpenter", "Furniture assembly", "60–90 min · bed, table, wardrobe or shelf", 399, "hammer", "carp", "60–90 min",
         ["One item put together", "All tools brought along", "Packaging tidied away"]),
    _new("drill-hang", "carpenter", "Drill & hang", "30 min · up to 3 holes", 149, "hammer", "carp", "30 min",
         ["Up to 3 holes, with plugs and screws", "Frame, mirror, shelf or curtain rod hung", "Dust cleaned up"]),
    _new("wood-polish", "carpenter", "Furniture & door polish", "3–4 hrs · per item", 1499, "hammer", "carp", "3–4 hrs",
         ["Surface sanded and cleaned", "Two coats of polish", "Handles and hinges cleaned"], strike=1899),
    _new("room-painting", "painting", "One-room painting", "1 day · walls up to 10 × 12 ft room", 3999, "roller", "paint", "1 day",
         ["Furniture and floor covered", "Small cracks filled", "Two coats of washable paint", "Room cleaned after the work"]),
    _new("wall-touchup", "painting", "Wall touch-up", "2–3 hrs · one wall", 899, "roller", "paint", "2–3 hrs",
         ["Stains and small cracks treated", "One wall painted in a matching shade", "Floor covered and cleaned"]),
    _new("waterproofing", "painting", "Bathroom waterproofing", "1 day · per bathroom", 2999, "roller", "plumb", "1 day",
         ["Leak and damp check", "Tile joints cleaned and sealed", "Waterproof coating on problem areas"]),
    _new("general-pest", "pest", "Cockroach & ant control", "60 min · whole home up to 2 BHK", 899, "bug", "pest", "60 min",
         ["Gel and spray in kitchen and bathrooms", "Low-smell chemicals", "Advice to keep them away"]),
    _new("mosquito", "pest", "Mosquito & bed bug spray", "90 min · whole home up to 2 BHK", 1299, "bug", "pest", "90 min",
         ["Spray in every room", "Mattress and corner treatment", "Safe to go back in after 3 hours"]),
    _new("facial", "salon", "Glow facial", "60 min · for women", 899, "scissors", "salon", "60 min",
         ["Cleanse, scrub and steam", "Massage and face mask", "Sealed, single-use kit"]),
    _new("blow-dry", "salon", "Hair styling & blow-dry", "45 min · for women", 449, "scissors", "salon", "45 min",
         ["Wash and conditioning", "Blow-dry, straight or curls", "Heat protection spray"]),
    _new("manicure", "salon", "Manicure & pedicure", "75 min · for women", 749, "scissors", "salon", "75 min",
         ["Hands and feet soaked and scrubbed", "Nails shaped and polished", "Sealed, single-use kit"]),
    _new("party-makeup", "salon", "Party makeup", "90 min · for women", 1999, "scissors", "salon", "90 min",
         ["Base, eyes and lips", "Simple hairstyle", "Saree or dupatta draping"]),
    _new("mens-grooming", "salon", "Men's haircut & beard", "45 min · for men", 299, "scissors", "salon", "45 min",
         ["Haircut of your choice", "Beard trim or shave", "Quick head massage"]),
    _new("massage", "salon", "Relaxing body massage", "60 min · women for women, men for men", 1299, "scissors", "salon", "60 min",
         ["Full body oil massage", "Fresh sheet and towels", "Professional of your own gender"]),
]


def seed(conn: Connection) -> None:
    """Add whatever the catalog and the home page don't have yet, as part of the caller's transaction. Existing rows are left alone."""
    with Session(conn) as db:
        have = set(db.scalars(select(Category.slug)))
        for slug, label, icon, tint, sort in CATEGORIES:
            if slug not in have:
                db.add(Category(slug=slug, label=label, icon=icon, tint=tint, sort=sort))
        have = set(db.scalars(select(Service.id)))
        for place, s in enumerate(SERVICES):
            if s["id"] not in have:
                db.add(Service(**s, sort=place))
        have = set(db.scalars(select(HomeSection.id)))
        for place, (id, kind, title, note, content) in enumerate(HOME):
            if id not in have:
                db.add(HomeSection(id=id, kind=kind, title=title, note=note, content=content, sort=place))
        if not db.get(Coupon, FIRST_COUPON["code"]):
            db.add(Coupon(**FIRST_COUPON))
        db.commit()
