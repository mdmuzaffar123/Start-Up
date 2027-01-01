"""What the app's home page shows right now."""
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.catalog import Category, Service
from app.models.coupon import Coupon
from app.models.home import HomeSection
from app.schemas.home import HomeOut, SectionOut
from app.services import coupons
from app.services.offer import on_offer
from app.services.slots import IST


def _on(item: dict, today: date) -> bool:
    return (item.get("startsOn") or "") <= today.isoformat() <= (item.get("endsOn") or "9")


def home(db: Session) -> HomeOut:
    today = datetime.now(IST).date()
    services = {s.id: s for s in db.scalars(select(Service).where(on_offer()).order_by(Service.sort, Service.id))}
    categories = set(db.scalars(select(Category.slug).where(Category.hidden.is_(False))))
    used = coupons.uses(db)
    running = {c.code for c in db.scalars(select(Coupon).where(Coupon.listed)) if coupons.state(c, used.get(c.code, 0)) == "running"}

    def leads_somewhere(link: str) -> bool:
        _, kind, *id = link.split("/")
        return id[0] in services if kind == "service" else id[0] in categories if kind == "category" else True

    greeting, sections = None, []
    for row in db.scalars(select(HomeSection).order_by(HomeSection.sort, HomeSection.id)):
        content, out = row.content, SectionOut(id=row.id, kind=row.kind, title=row.title, note=row.note)
        if row.kind == "greeting":
            own = content.get("own")
            greeting = own if own and _on(own, today) else None
            continue
        if row.hidden:
            continue
        if row.kind == "cards":
            out.cards = [c for c in content["cards"] if leads_somewhere(c["link"])]
        elif row.kind == "slides":
            out.cards = [s for s in content["slides"] if leads_somewhere(s["link"]) and _on(s, today) and (not s["coupon"] or s["coupon"] in running)]
        elif row.kind == "big":
            out.cards = [c for c in content["cards"] if c["service"] in services]
        elif row.kind == "popular":
            out.kind, out.look, out.services = "services", "shelf", [id for id, s in services.items() if s.popular]
        elif row.kind == "services":
            out.look = content["look"]
            if slug := content["category"]:
                out.services, out.more = [id for id, s in services.items() if s.category_slug == slug], f"/category/{slug}"
            else:
                out.services, out.more = [id for id in content["ids"] if id in services], "/services"
        if out.kind in ("cards", "slides", "big") and not out.cards or out.kind == "services" and not out.services:
            continue
        sections.append(out)
    return HomeOut(greeting=greeting, sections=sections)
