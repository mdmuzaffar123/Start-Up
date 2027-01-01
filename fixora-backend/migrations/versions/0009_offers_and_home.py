"""Offers and the app's home page can be changed on the admin website"""
from alembic import op
import sqlalchemy as sa

revision = '0009'
down_revision = '0008'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'coupons',
        sa.Column('code', sa.String(length=20), nullable=False),
        sa.Column('percent', sa.Integer(), nullable=True),
        sa.Column('max_off', sa.Integer(), nullable=True),
        sa.Column('amount', sa.Integer(), nullable=True),
        sa.Column('category_slug', sa.String(length=40), nullable=True),
        sa.Column('min_spend', sa.Integer(), nullable=False),
        sa.Column('first_booking', sa.Boolean(), nullable=False),
        sa.Column('per_customer', sa.Integer(), nullable=True),
        sa.Column('total_uses', sa.Integer(), nullable=True),
        sa.Column('starts_on', sa.Date(), nullable=True),
        sa.Column('ends_on', sa.Date(), nullable=True),
        sa.Column('listed', sa.Boolean(), nullable=False),
        sa.Column('paused', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('code'),
    )
    op.create_table(
        'home_sections',
        sa.Column('id', sa.String(length=40), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('title', sa.String(length=40), nullable=False),
        sa.Column('note', sa.String(length=80), nullable=False),
        sa.Column('content', sa.JSON(), nullable=False),
        sa.Column('sort', sa.Integer(), nullable=False),
        sa.Column('hidden', sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('bookings') as batch_op:
        batch_op.add_column(sa.Column('coupon_discount', sa.Integer(), nullable=False, server_default='0'))
        batch_op.create_index('ix_bookings_coupon', ['coupon'])
    # There was only one coupon until now: 20% off, up to ₹400.
    op.execute("UPDATE bookings SET coupon_discount = CASE WHEN item_total >= 1998 THEN 400 ELSE (item_total * 20 + 50) / 100 END WHERE coupon = 'FIXORA20'")


def downgrade() -> None:
    with op.batch_alter_table('bookings') as batch_op:
        batch_op.drop_index('ix_bookings_coupon')
        batch_op.drop_column('coupon_discount')
    op.drop_table('home_sections')
    op.drop_table('coupons')
