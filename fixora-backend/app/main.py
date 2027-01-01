"""Fixora API entrypoint.

Run:  uvicorn app.main:app --reload
Docs: http://localhost:8000/docs
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine
from app.db.migrate import prepare_database
from app.api.routes import account, addresses, admin, admin_catalog, assistant, auth, bookings, catalog, coupons, crm, health, home, partner, partner_profile, payments, photos, reports, rules, staff, visits


@asynccontextmanager
async def lifespan(app: FastAPI):
    prepare_database(engine)
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

origins = ["*"] if settings.CORS_ORIGINS == "*" else [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(catalog.router)
app.include_router(bookings.router)
app.include_router(addresses.router)
app.include_router(partner.router)
app.include_router(partner_profile.router)
app.include_router(payments.router)
app.include_router(account.router)
app.include_router(assistant.router)
app.include_router(visits.router)
app.include_router(crm.router)
app.include_router(admin_catalog.router)
app.include_router(photos.router)
app.include_router(coupons.router)
app.include_router(coupons.admin_router)
app.include_router(home.router)
app.include_router(home.admin_router)
app.include_router(rules.router)
app.include_router(rules.admin_router)
app.include_router(staff.me_router)
app.include_router(staff.router)
app.include_router(reports.router)
app.include_router(admin.router)
app.include_router(admin.page)


@app.get("/", tags=["health"])
def root():
    return {"message": "Fixora API", "docs": "/docs"}
