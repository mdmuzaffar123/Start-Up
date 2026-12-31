"""Add columns that are new in the models to tables that already exist.

`create_all` only creates missing tables. This keeps a development database
usable across updates. It can't rename, drop or change columns: move to Alembic
before there is production data to look after.
"""
from sqlalchemy import Engine, inspect, text

from app.core.database import Base


def add_missing_columns(engine: Engine) -> list[str]:
    added = []
    quote = engine.dialect.identifier_preparer.quote
    existing_tables = inspect(engine)
    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            present = {c["name"] for c in existing_tables.get_columns(table.name)}
            for col in table.columns:
                if col.name in present:
                    continue
                if not col.nullable and col.server_default is None:
                    raise RuntimeError(f"{table.name}.{col.name} needs a server_default to be added to existing rows")
                ddl = f"ALTER TABLE {quote(table.name)} ADD COLUMN {quote(col.name)} {col.type.compile(engine.dialect)}"
                if col.server_default is not None:
                    ddl += f" DEFAULT {col.server_default.arg}" + ("" if col.nullable else " NOT NULL")
                conn.execute(text(ddl))
                added.append(f"{table.name}.{col.name}")
    return added
