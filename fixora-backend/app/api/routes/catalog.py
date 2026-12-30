"""Read-only catalog endpoints the customer app consumes."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.catalog import Category, Service
from app.schemas.catalog import CategoryOut, ServiceOut

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.scalars(select(Category).order_by(Category.sort)).all()


@router.get("/services", response_model=list[ServiceOut])
def list_services(category: str | None = None, db: Session = Depends(get_db)):
    q = select(Service)
    if category:
        q = q.where(Service.category_slug == category)
    return db.scalars(q).all()


@router.get("/services/{service_id}", response_model=ServiceOut)
def get_service(service_id: str, db: Session = Depends(get_db)):
    svc = db.get(Service, service_id)
    if not svc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Service not found")
    return svc
