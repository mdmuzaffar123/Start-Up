"""Bring the database up to date: run the Alembic migrations, then fill an empty catalog.

Runs every time the server starts, locally and live, so both go through the same steps.
"""
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, inspect, text

from app.db.seed import seed

MIGRATIONS = Path(__file__).resolve().parents[2] / "migrations"
LOCK_ID = 7203815  # any fixed number: two servers starting together take turns


def alembic_config(conn: Connection) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS).replace("%", "%%"))
    config.attributes["connection"] = conn
    return config


def prepare_database(engine: Engine) -> None:
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": LOCK_ID})
        config = alembic_config(conn)
        tables = inspect(conn).get_table_names()
        if "users" in tables and "alembic_version" not in tables:
            command.stamp(config, "0001")  # a local database made before migrations existed
        command.upgrade(config, "head")
        seed(conn)
