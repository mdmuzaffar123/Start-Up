"""Two services' texts say "partner" like the rest of the app"""
from alembic import op
import sqlalchemy as sa

revision = '0012'
down_revision = '0011'
branch_labels = None
depends_on = None

WORDS = (
    ('deep-2bhk', '2 professionals', '2 partners'),
    ('massage', 'Professional of your own gender', 'Therapist of your own gender'),
)
SERVICES = sa.table('services', sa.column('id', sa.String), sa.column('meta', sa.String), sa.column('included', sa.JSON), sa.column('packages', sa.JSON))


def _change(value, old: str, new: str):
    if isinstance(value, str):
        return value.replace(old, new)
    if isinstance(value, list):
        return [_change(v, old, new) for v in value]
    if isinstance(value, dict):
        return {k: _change(v, old, new) for k, v in value.items()}
    return value


def _reword(words) -> None:
    conn = op.get_bind()
    for id_, old, new in words:
        row = conn.execute(sa.select(SERVICES).where(SERVICES.c.id == id_)).mappings().first()
        if row:  # a new database gets its services after this
            conn.execute(sa.update(SERVICES).where(SERVICES.c.id == id_).values({c: _change(row[c], old, new) for c in ('meta', 'included', 'packages')}))


def upgrade() -> None:
    _reword(WORDS)


def downgrade() -> None:
    _reword([(id_, new, old) for id_, old, new in WORDS])
