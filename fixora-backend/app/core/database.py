"""Database engine, session factory, and declarative Base."""
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings

if settings.DATABASE_URL.startswith("sqlite"):
    # SQLite needs this flag when used across threads (FastAPI does that).
    options = {"connect_args": {"check_same_thread": False}}
else:
    # Replaces connections that the database dropped, for example after a restart.
    options = {"pool_pre_ping": True}

engine = create_engine(settings.DATABASE_URL, **options)

if engine.dialect.name == "postgresql":

    @event.listens_for(engine, "connect")
    def _use_utc(connection, _record):
        """Times are stored as UTC without a zone, so PostgreSQL must not convert them to its own."""
        connection.cursor().execute("SET TIME ZONE 'UTC'")
        connection.commit()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """All ORM models inherit from this."""
    pass
