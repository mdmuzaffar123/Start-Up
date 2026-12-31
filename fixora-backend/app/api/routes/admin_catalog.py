"""Changing what Fixora sells, from the admin website.

Nothing is deleted, only hidden: old bookings and workers' skills still point at it. Bookings keep the
name and price they were made with.
"""
import re
import secrets
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.routes.admin import require_admin
from app.db.seed import CATEGORIES, SERVICES
from app.models.booking import Booking, BookingItem
from app.models.catalog import Category, Service
from app.models.partner import Partner
from app.models.photo import Photo
from app.models.user import User
from app.schemas.admin_catalog import AdminCategory, AdminService, CatalogOut, CategoryIn, OrderIn, PricesIn, Rules, ServiceIn
from app.services.audit import record
from app.services.pricing import GST_PERCENT, PLATFORM_FEE_PERCENT, VISIT_FEE

router = APIRouter(prefix="/admin/api/catalog", tags=["admin"], dependencies=[Depends(require_admin)])

SEEDED = {s["id"] for s in SERVICES}, {c[0] for c in CATEGORIES}


def _bad(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _find[T](db: Session, model: type[T], id: str) -> T:
    if not (row := db.get(model, id)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{model.__name__} not found")
    return row


def _new_id(name: str) -> str:
    """Readable, and never one the app or an old booking already uses."""
    words = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:28].strip("-")
    return f"{words or 'new'}-{secrets.token_hex(3)}"


def _check_photo(db: Session, path: str | None) -> None:
    if path and not db.scalar(select(func.count()).select_from(Photo).where(Photo.id == path[8:-4])):
        raise _bad("That photo didn't arrive. Please choose it again.")


@router.get("", response_model=CatalogOut)
def everything(db: Session = Depends(get_db)):
    jobs = dict(db.execute(
        select(BookingItem.service_id, func.count(func.distinct(BookingItem.booking_id)))
        .join(Booking, Booking.id == BookingItem.booking_id).where(Booking.status == "completed").group_by(BookingItem.service_id)
    ).all())
    workers = Counter(t for trades in db.scalars(select(Partner.trades).where(Partner.status == "approved")) for t in trades)
    services, categories = SEEDED
    return CatalogOut(
        categories=[
            AdminCategory.model_validate(c).model_copy(update={"workers": workers[c.slug], "built_in": c.slug in categories})
            for c in db.scalars(select(Category).order_by(Category.sort, Category.slug))
        ],
        services=[
            AdminService.model_validate(s).model_copy(update={"jobs": jobs.get(s.id, 0), "built_in": s.id in services})
            for s in db.scalars(select(Service).order_by(Service.sort, Service.id))
        ],
        rules=Rules(visit_fee=VISIT_FEE, gst_percent=GST_PERCENT, platform_fee_percent=PLATFORM_FEE_PERCENT),
    )


# --- Several at once


@router.post("/prices", status_code=status.HTTP_204_NO_CONTENT)
def set_prices(body: PricesIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    for id, price in body.prices.items():
        service = _find(db, Service, id)
        if service.packages:
            raise _bad(f"{service.name} has packages. Open it to change their prices.")
        if service.price == price:
            continue
        if service.strike and service.strike <= price:
            service.strike = None  # an "old price" below the new one makes no sense
        record(db, admin, f"Changed the price of {service.name} from ₹{service.price:,} to ₹{price:,}", f"/services/{id}")
        service.price = price
    db.commit()


@router.post("/order/{kind}", status_code=status.HTTP_204_NO_CONTENT)
def set_order(kind: str, body: OrderIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """These, in this order. They share out the places they already had, so everything else stays put."""
    if kind not in ("services", "categories"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    if len(set(body.ids)) != len(body.ids):
        raise _bad("Something is in the list twice")
    rows = [_find(db, Service if kind == "services" else Category, id) for id in body.ids]
    places = sorted(r.sort for r in rows)
    if len(set(places)) != len(places):  # never expected, but two in one place could not be told apart
        places = list(range(places[0], places[0] + len(places)))
    for row, place in zip(rows, places):
        row.sort = place
    record(db, admin, f"Changed the order of {kind}", "/services")
    db.commit()


# --- Services


def _save(db: Session, service: Service, body: ServiceIn) -> list[str]:
    """Copies the form onto the service, and says what changed, for the log."""
    category = _find(db, Category, body.category_slug)
    if body.strike is not None and body.strike <= body.price:
        raise _bad("The old price has to be higher than the price")
    if body.image != service.image:
        _check_photo(db, body.image)
    if service.category_slug != category.slug:
        service.icon, service.tint = category.icon, category.tint  # shown when there is no photo
    values = body.model_dump(exclude={"clear_rating"})
    if body.clear_rating:
        values |= {"rating": 0, "reviews": ""}
    names = {"category_slug": "category", "duration_label": "time", "meta": "short line", "strike": "old price", "included": "what's included",
             "popular": "popular", "image": "photo", "rating": "sample rating removed"}
    changed = []
    for field, value in values.items():
        old = getattr(service, field)
        if old == value:
            continue
        setattr(service, field, value)
        if field == "price":
            changed.append(f"price ₹{old or 0:,} to ₹{value:,}")
        elif field != "reviews":
            changed.append(names.get(field, field))
    return changed


@router.post("/services", status_code=status.HTTP_201_CREATED)
def add_service(body: ServiceIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict[str, str]:
    place = (db.scalar(select(func.max(Service.sort))) or 0) + 1
    service = Service(id=_new_id(body.name), rating=0, reviews="", sort=place, hidden=False)
    _save(db, service, body)
    db.add(service)
    record(db, admin, f"Added the service {service.name} at ₹{service.price:,}", f"/services/{service.id}")
    db.commit()
    return {"id": service.id}


@router.post("/services/{id}", status_code=status.HTTP_204_NO_CONTENT)
def edit_service(id: str, body: ServiceIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    service = _find(db, Service, id)
    if changed := _save(db, service, body):
        record(db, admin, f"Changed {service.name}: {', '.join(changed)}", f"/services/{id}")
        db.commit()


@router.post("/services/{id}/{action}", status_code=status.HTTP_204_NO_CONTENT)
def show_service(id: str, action: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    _set_hidden(db, admin, _find(db, Service, id), action, f"/services/{id}")


# --- Categories


@router.post("/categories", status_code=status.HTTP_201_CREATED)
def add_category(body: CategoryIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict[str, str]:
    _check_photo(db, body.image)
    _check_label(db, body.label)
    place = (db.scalar(select(func.max(Category.sort))) or 0) + 1
    category = Category(slug=_new_id(body.label), sort=place, hidden=False, **body.model_dump())
    db.add(category)
    record(db, admin, f"Added the category {category.label}", f"/services/category/{category.slug}")
    db.commit()
    return {"id": category.slug}


@router.post("/categories/{slug}", status_code=status.HTTP_204_NO_CONTENT)
def edit_category(slug: str, body: CategoryIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    category = _find(db, Category, slug)
    if body.image != category.image:
        _check_photo(db, body.image)
    _check_label(db, body.label, slug)
    if any(getattr(category, k) != v for k, v in body.model_dump().items()):
        was = category.label
        for k, v in body.model_dump().items():
            setattr(category, k, v)
        record(db, admin, f"Changed the category {was}" + (f", now called {body.label}" if was != body.label else ""), f"/services/category/{slug}")
        db.commit()


@router.post("/categories/{slug}/{action}", status_code=status.HTTP_204_NO_CONTENT)
def show_category(slug: str, action: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Hiding a category hides everything in it."""
    category = _find(db, Category, slug)
    others = select(func.count()).select_from(Category).where(Category.hidden.is_(False), Category.slug != slug)
    if action == "hide" and not db.scalar(others):
        raise _bad("The app needs at least one category")
    _set_hidden(db, admin, category, action, f"/services/category/{slug}")


def _check_label(db: Session, label: str, slug: str | None = None) -> None:
    if db.scalars(select(Category.slug).where(func.lower(Category.label) == label.lower(), Category.slug != (slug or ""))).first():
        raise _bad("There is already a category with this name")


def _set_hidden(db: Session, admin: User, row: Service | Category, action: str, link: str) -> None:
    if action not in ("hide", "show"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    if row.hidden != (action == "hide"):
        row.hidden = action == "hide"
        name = row.name if isinstance(row, Service) else f"the category {row.label}"
        record(db, admin, f"{'Hid' if row.hidden else 'Showed'} {name}{' from customers' if row.hidden else ' to customers again'}", link)
        db.commit()
