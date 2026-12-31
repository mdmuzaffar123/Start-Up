"""Read-only catalog endpoints the customer app consumes."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.catalog import Category, Service
from app.schemas.catalog import CategoryOut, ServiceOut
from app.services.offer import on_offer

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(hidden: bool = False, db: Session = Depends(get_db)):
    """`hidden` adds the ones no longer offered, for naming what is in older bookings."""
    q = select(Category).order_by(Category.sort, Category.slug)
    return db.scalars(q if hidden else q.where(Category.hidden.is_(False))).all()


@router.get("/services", response_model=list[ServiceOut])
def list_services(category: str | None = None, hidden: bool = False, db: Session = Depends(get_db)):
    q = select(Service).order_by(Service.sort, Service.id)
    if category:
        q = q.where(Service.category_slug == category)
    if not hidden:
        return db.scalars(q.where(on_offer())).all()
    offered = set(db.scalars(select(Service.id).where(on_offer())))
    return [ServiceOut.model_validate(s).model_copy(update={"hidden": s.id not in offered}) for s in db.scalars(q)]


@router.get("/services/{service_id}", response_model=ServiceOut)
def get_service(service_id: str, db: Session = Depends(get_db)):
    svc = db.scalars(select(Service).where(Service.id == service_id, on_offer())).first()
    if not svc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Service not found")
    return svc
