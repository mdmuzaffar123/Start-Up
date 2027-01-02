"""Database engine, session factory, and declarative Base."""
import ssl

from sqlalchemy import URL, create_engine, event, make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings



def how_to_connect(address: str) -> tuple[URL, dict]:
    """The address and options for create_engine."""
    url = make_url(address)
    if url.get_backend_name() == "sqlite":
        # SQLite needs this flag when used across threads (FastAPI does that).
        return url, {"connect_args": {"check_same_thread": False}}
    # Replaces connections that the database dropped, for example after a restart.
    options = {"pool_pre_ping": True}
    # Neon and others end the address with ?sslmode=require&channel_binding=require, which pg8000 doesn't know.
    if url.query.get("sslmode") in ("require", "verify-ca", "verify-full"):
        options["connect_args"] = {"ssl_context": ssl.create_default_context()}
    url = url.difference_update_query(["sslmode", "channel_binding"])
    # Neon's shared "-pooler" address forgets the time zone set below, so go to the database itself.
    if url.host and url.host.endswith(".neon.tech"):
        url = url.set(host=url.host.replace("-pooler.", ".", 1))
    return url, options


_url, _options = how_to_connect(settings.DATABASE_URL)
engine = create_engine(_url, **_options)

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
