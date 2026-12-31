"""Admin website: when jobs finished, who opened the app, blocked customers, and a log of admins' changes"""
from datetime import datetime, timezone

from alembic import op
import sqlalchemy as sa

revision = '0007'
down_revision = '0006'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'visits',
        sa.Column('day', sa.Date(), nullable=False),
        sa.Column('visitor', sa.String(length=36), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('day', 'visitor'),
    )
    op.create_index('ix_visits_user_day', 'visits', ['user_id', 'day'], unique=False)
    op.create_table(
        'admin_log',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('admin_id', sa.Integer(), nullable=False),
        sa.Column('action', sa.String(length=300), nullable=False),
        sa.Column('link', sa.String(length=60), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['admin_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('blocked_at', sa.DateTime(), nullable=True))
    with op.batch_alter_table('bookings') as batch_op:
        batch_op.add_column(sa.Column('completed_at', sa.DateTime(), nullable=True))
        batch_op.create_index('ix_bookings_completed_at', ['completed_at'], unique=False)

    # Jobs that are already done have the time in their history.
    bookings = sa.table('bookings', sa.column('id', sa.Integer), sa.column('history', sa.JSON), sa.column('completed_at', sa.DateTime))
    conn = op.get_bind()
    for id_, history in conn.execute(sa.select(bookings.c.id, bookings.c.history)).all():
        if done := (history or {}).get('completed'):
            when = datetime.fromisoformat(done).astimezone(timezone.utc).replace(tzinfo=None)
            conn.execute(sa.update(bookings).where(bookings.c.id == id_).values(completed_at=when))


def downgrade() -> None:
    with op.batch_alter_table('bookings') as batch_op:
        batch_op.drop_index('ix_bookings_completed_at')
        batch_op.drop_column('completed_at')
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('blocked_at')
    op.drop_table('admin_log')
    op.drop_table('visits')
