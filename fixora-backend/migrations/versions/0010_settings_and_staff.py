"""The owner can change fees and let staff into the admin website"""
from alembic import op
import sqlalchemy as sa

revision = '0010'
down_revision = '0009'
branch_labels = None
depends_on = None

NUMBERS = {
    'visit_fee': 49, 'gst_percent': 18, 'platform_fee_percent': 18, 'plus_percent': 10, 'plus_max': 400,
    'plus_price_3m': 179, 'plus_price_12m': 499, 'referral_reward': 150, 'online_cashback': 25,
}


def upgrade() -> None:
    rules = op.create_table(
        'rules',
        sa.Column('id', sa.Integer(), nullable=False),
        *(sa.Column(name, sa.Integer(), nullable=False) for name in NUMBERS),
        sa.Column('company_name', sa.String(length=80), nullable=False),
        sa.Column('company_address', sa.String(length=200), nullable=False),
        sa.Column('company_gstin', sa.String(length=15), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.bulk_insert(rules, [{'id': 1, **NUMBERS, 'company_name': 'Fixora', 'company_address': '', 'company_gstin': ''}])
    op.create_table(
        'staff',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('phone', sa.String(length=20), nullable=False),
        sa.Column('name', sa.String(length=80), nullable=False),
        sa.Column('areas', sa.JSON(), nullable=False),
        sa.Column('off', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('phone'),
    )
    with op.batch_alter_table('bookings') as batch_op:  # GST was always 18% until now
        batch_op.add_column(sa.Column('gst_percent', sa.Integer(), nullable=False, server_default='18'))


def downgrade() -> None:
    with op.batch_alter_table('bookings') as batch_op:
        batch_op.drop_column('gst_percent')
    op.drop_table('staff')
    op.drop_table('rules')
