"""Seed the catalog with the app's exact data so the API is a drop-in for the
app's former local `src/data/catalog.ts`."""
from sqlalchemy import Connection, select
from sqlalchemy.orm import Session

from app.models.catalog import Category, Service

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
         rating=4.78, reviews="9.2k", icon="broom", tint="pest", duration_label="60–75 min", popular=False,
         included=["Floor, wall tile and grout descaling", "WC, washbasin and fittings sanitised", "Exhaust fan and mirror polish"],
         packages=[]),
    dict(id="sofa", category_slug="cleaning", name="Sofa shampoo — 5 seater",
         meta="90 min · foam + vacuum extraction", price=1099, strike=None,
         rating=4.69, reviews="3.8k", icon="sofa", tint="carp", duration_label="90 min", popular=False,
         included=["Foam shampoo of all seats and cushions", "Vacuum extraction of dirt and mites", "Fabric-safe deodorise"],
         packages=[]),
    dict(id="kitchen", category_slug="cleaning", name="Kitchen + chimney degrease",
         meta="2–3 hrs · includes chimney filter wash", price=1349, strike=None,
         rating=4.74, reviews="6.1k", icon="ac", tint="ac", duration_label="2–3 hrs", popular=False,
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
]


def seed(conn: Connection) -> None:
    """Fill the catalog if it's empty, as part of the caller's transaction."""
    with Session(conn) as db:
        if not db.scalars(select(Category)).first():
            for slug, label, icon, tint, sort in CATEGORIES:
                db.add(Category(slug=slug, label=label, icon=icon, tint=tint, sort=sort))
        if not db.scalars(select(Service)).first():
            for s in SERVICES:
                db.add(Service(**s))
        db.commit()
