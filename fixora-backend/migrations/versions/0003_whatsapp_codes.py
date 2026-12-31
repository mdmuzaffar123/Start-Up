"""Remember which login codes went out by WhatsApp"""
from alembic import op
import sqlalchemy as sa

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('otp_codes') as batch_op:
        batch_op.add_column(sa.Column('by_whatsapp', sa.Boolean(), server_default=sa.false(), nullable=False))


def downgrade() -> None:
    with op.batch_alter_table('otp_codes') as batch_op:
        batch_op.drop_column('by_whatsapp')
