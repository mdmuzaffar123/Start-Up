"""Professionals: how far they travel, training, helpers, bank details, and settling money with Fixora"""
from alembic import op
import sqlalchemy as sa

revision = '0006'
down_revision = '0005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'partner_banks',
        sa.Column('partner_id', sa.Integer(), nullable=False),
        sa.Column('account_name', sa.String(length=80), nullable=False),
        sa.Column('account_number', sa.String(length=18), nullable=False),
        sa.Column('ifsc', sa.String(length=11), nullable=False),
        sa.Column('upi', sa.String(length=80), nullable=False),
        sa.Column('pan', sa.String(length=10), nullable=False),
        sa.Column('gstin', sa.String(length=15), nullable=False),
        sa.ForeignKeyConstraint(['partner_id'], ['partners.user_id']),
        sa.PrimaryKeyConstraint('partner_id'),
    )
    op.create_table(
        'helpers',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('partner_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=80), nullable=False),
        sa.Column('phone', sa.String(length=20), nullable=False),
        sa.Column('status', sa.String(length=12), nullable=False),
        sa.ForeignKeyConstraint(['partner_id'], ['partners.user_id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_helpers_partner_id', 'helpers', ['partner_id'], unique=False)
    op.create_table(
        'settlements',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('partner_id', sa.Integer(), nullable=False),
        sa.Column('amount', sa.Integer(), nullable=False),
        sa.Column('note', sa.String(length=60), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['partner_id'], ['partners.user_id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('partner_id', 'note'),
    )
    op.create_index('ix_settlements_partner_id', 'settlements', ['partner_id'], unique=False)
    with op.batch_alter_table('partners') as batch_op:
        batch_op.add_column(sa.Column('travel_km', sa.Integer(), server_default=sa.text('25'), nullable=False))
        batch_op.add_column(sa.Column('training_done', sa.JSON(), server_default=sa.text("'[]'"), nullable=False))


def downgrade() -> None:
    with op.batch_alter_table('partners') as batch_op:
        batch_op.drop_column('training_done')
        batch_op.drop_column('travel_km')
    op.drop_table('settlements')
    op.drop_table('helpers')
    op.drop_table('partner_banks')
