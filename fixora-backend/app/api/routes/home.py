"""The app's home page, and changing it on the admin website."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.routes.admin import require_admin
from app.api.routes.admin_catalog import _bad, _check_photo, _find
from app.models.catalog import Category, Service
from app.models.coupon import Coupon
from app.models.home import HomeSection
from app.models.user import User
from app.schemas.admin_catalog import OrderIn
from app.schemas.home import CONTENT, AdminSection, HomeOut, SectionIn
from app.services.audit import record
from app.services.home import home

router = APIRouter(prefix="/home", tags=["home"])
admin_router = APIRouter(prefix="/admin/api/home", tags=["admin"], dependencies=[Depends(require_admin)])

UNTITLED = {"greeting": "the greeting", "cards": "the photos at the top", "categories": "the categories", "ac": "the AC card"}
ALWAYS = ("greeting", "categories")  # the page makes no sense without them
TOP = ("greeting", "cards")  # drawn together, above everything else


@router.get("", response_model=HomeOut)
def show_home(db: Session = Depends(get_db)):
    return home(db)


@admin_router.get("", response_model=list[AdminSection])
def everything(db: Session = Depends(get_db)):
    return db.scalars(select(HomeSection).order_by(HomeSection.sort, HomeSection.id)).all()


def _name(section: HomeSection) -> str:
    return UNTITLED.get(section.kind) or f"“{section.title}”"


def _checked(db: Session, kind: str, body: SectionIn, before: dict) -> dict:
    """The content as it will be stored, once everything in it is known to exist."""
    if kind not in UNTITLED and len(body.title) < 2:
        raise _bad("Give it a title")
    try:
        content = CONTENT[kind].model_validate(body.content).model_dump(mode="json", by_alias=True)
    except ValidationError as e:
        raise _bad(str(e.errors()[0]["msg"]).removeprefix("Value error, "))
    for card in content.get("cards", []) + content.get("slides", []):
        link = card.get("link") or f"/service/{card['service']}"
        _, place, *id = link.split("/")
        if place in ("service", "category"):
            _find(db, Service if place == "service" else Category, id[0])
        elif not card["photo"]:
            raise _bad(f"Choose a photo for “{card.get('label') or card['title']}”")
        if card["photo"] and card["photo"].startswith("/") and card["photo"] not in str(before):
            _check_photo(db, card["photo"])
        if card.get("coupon"):
            coupon = db.get(Coupon, card["coupon"])
            if not coupon or not coupon.listed:
                raise _bad("Choose an offer that is shown in the cart")
    for id in content.get("ids", []):
        _find(db, Service, id)
    if content.get("category"):
        _find(db, Category, content["category"])
    return content


@admin_router.post("/order", status_code=status.HTTP_204_NO_CONTENT)
def set_order(body: OrderIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Every section that can move, in its new order."""
    rows = {r.id: r for r in db.scalars(select(HomeSection).where(HomeSection.kind.not_in(TOP)))}
    if sorted(body.ids) != sorted(rows):
        raise _bad("The home page has changed meanwhile. Please try again.")
    for place, id in enumerate(body.ids):
        rows[id].sort = place + 10
    record(db, admin, "Changed the order of the home page", "/home")
    db.commit()


@admin_router.post("/sections", status_code=status.HTTP_201_CREATED)
def add_section(body: SectionIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict[str, str]:
    """A new row of services, at the end."""
    content = _checked(db, "services", body, {})
    last = db.scalar(select(func.max(HomeSection.sort))) or 0
    section = HomeSection(id=f"row-{secrets.token_hex(3)}", kind="services", title=body.title, note=body.note, content=content, sort=last + 1, hidden=False)
    db.add(section)
    record(db, admin, f"Added {_name(section)} to the home page", f"/home/{section.id}")
    db.commit()
    return {"id": section.id}


@admin_router.post("/sections/{id}", status_code=status.HTTP_204_NO_CONTENT)
def edit_section(id: str, body: SectionIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    section = _find(db, HomeSection, id)
    content = _checked(db, section.kind, body, section.content)
    title, note = ("", "") if section.kind in UNTITLED else (body.title, body.note)
    if (section.title, section.note, section.content) == (title, note, content):
        return
    was = _name(section)
    section.title, section.note, section.content = title, note, content
    record(db, admin, f"Changed {was} on the home page" + (f", now called {_name(section)}" if _name(section) != was else ""), f"/home/{id}")
    db.commit()


@admin_router.post("/sections/{id}/{action}", status_code=status.HTTP_204_NO_CONTENT)
def show_section(id: str, action: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    section = _find(db, HomeSection, id)
    if action not in ("hide", "show"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    if section.kind in ALWAYS:
        raise _bad("This part always shows")
    if section.hidden != (action == "hide"):
        section.hidden = action == "hide"
        record(db, admin, f"{'Hid' if section.hidden else 'Showed'} {_name(section)} on the home page", f"/home/{id}")
        db.commit()
