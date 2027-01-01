"""Services have no made-up ratings: they are worked out from customers' bookings"""
from alembic import op
import sqlalchemy as sa

revision = '0011'
down_revision = '0010'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('services') as batch_op:
        batch_op.drop_column('reviews')
        batch_op.drop_column('rating')


def downgrade() -> None:
    with op.batch_alter_table('services') as batch_op:
        batch_op.add_column(sa.Column('rating', sa.Float(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('reviews', sa.String(length=20), nullable=False, server_default=''))
