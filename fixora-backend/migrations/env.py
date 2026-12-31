"""Alembic setup. The server passes its connection in; the `alembic` command opens one."""
from alembic import context

from app.core.database import Base, engine
from app.db import tables  # noqa: F401  (registers them)


def run(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        render_as_batch=connection.dialect.name == "sqlite",  # SQLite can't alter columns in place
    )
    with context.begin_transaction():
        context.run_migrations()


if (given := context.config.attributes.get("connection")) is not None:
    run(given)
else:
    with engine.connect() as connection:
        run(connection)
