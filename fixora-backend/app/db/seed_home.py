"""The home page and the offer that Fixora starts with.

The app has the same home page inside it, for when there is no connection (`fixora-app/src/data/home.ts`).
"""


def _card(label, photo, link):
    return {"label": label, "photo": photo, "link": link}


def _slide(eyebrow, title, note, cta, photo, color, link, coupon=None):
    return {"startsOn": None, "endsOn": None, "eyebrow": eyebrow, "title": title, "note": note, "cta": cta, "photo": photo, "color": color, "link": link, "coupon": coupon}


def _big(title, note, detail, photo, service):
    return {"title": title, "note": note, "detail": detail, "photo": photo, "service": service}


def _row(look, category=None, ids=()):
    return {"look": look, "category": category, "ids": list(ids)}


# id, kind, title, note, content
HOME = [
    ("greeting", "greeting", "", "", {"own": None}),
    ("top", "cards", "", "", {"cards": [
        _card("Home deep clean", "team", "/service/deep-2bhk"),
        _card("Get party ready", "couple", "/service/party-makeup"),
        _card("Sofa shampoo", None, "/service/sofa"),
        _card("Light it up", "string-lights", "/service/light-install"),
        _card("Pest-free home", "general-pest", "/category/pest"),
    ]}),
    ("categories", "categories", "", "", {}),
    ("spotlight", "slides", "In the spotlight", "", {"slides": [
        _slide("New to Fixora", "20% off your first booking", "Code FIXORA20 · up to ₹400", "Browse", "team", "green", "/services", "FIXORA20"),
        _slide("Massage at home", "One hour, just for you", "", "Book now", None, "sky", "/service/massage"),
        _slide("Party makeup", "Ready for every wedding", "", "Book now", None, "pink", "/service/party-makeup"),
        _slide("Fixora Plus", "No visit fee, 10% off", "On every booking", "Join", "kitchen", "black", "/(tabs)/plus"),
        _slide("Refer & earn", "₹150 for you and a friend", "", "Invite", "couple", "peach", "/refer"),
    ]}),
    ("new", "services", "New and noteworthy", "", _row("tiles", ids=["washing-machine", "party-makeup", "waterproofing", "furniture-assembly", "mosquito", "light-install"])),
    ("popular", "popular", "Popular services", "A good place to start", {}),
    ("again", "again", "Book again", "Services you've had before", {}),
    ("ac-card", "ac", "", "", {}),
    ("salon", "services", "Salon at home", "Relax, we'll come to you", _row("shelf", "salon")),
    ("upgrades", "big", "Home upgrades", "Bigger jobs, one fixed price", {"cards": [
        _big("Fresh walls", "Washable paint, clean finish", "Done in a day", "tall-painting", "room-painting"),
        _big("No more damp", "Stop leaks at the source", "Per bathroom", "tall-bathroom", "waterproofing"),
        _big("Wood that shines", "Tables, doors, cupboards", "Two coats", "tall-wood", "wood-polish"),
    ]}),
    ("repairs", "services", "Quick home repairs", "Taps, switches, drilling and more", _row("shelf", ids=["tap-leak", "switch-socket", "drill-hang", "fan-install", "drain-block"])),
    ("ac-repairs", "services", "AC & appliance repair", "", _row("shelf", "ac")),
]

FIRST_COUPON = dict(code="FIXORA20", percent=20, max_off=400, first_booking=True)
