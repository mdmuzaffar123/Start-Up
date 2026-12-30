"""Fixora API entrypoint.

Run:  uvicorn app.main:app --reload
Docs: http://localhost:8000/docs
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, engine
from app.db.seed import seed
from app.models import booking as _booking  # noqa: F401  (register tables)
from app.models import catalog as _catalog  # noqa: F401  (register tables)
from app.models import user as _user  # noqa: F401  (register tables)
from app.api.routes import auth, bookings, catalog, health


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Dev convenience: create tables and seed on startup.
    # In production you'd use Alembic migrations instead.
    Base.metadata.create_all(bind=engine)
    seed()
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

origins = ["*"] if settings.CORS_ORIGINS == "*" else [o.strip() for o in settings.CORS_ORIGINS.split(",")]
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


@app.get("/", tags=["health"])
def root():
    return {"message": "Fixora API", "docs": "/docs"}
