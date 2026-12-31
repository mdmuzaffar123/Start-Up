"""Log in with email, Google or Apple: accounts may have no phone number"""
from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('users') as batch_op:
        batch_op.alter_column('phone', existing_type=sa.String(length=20), nullable=True)
        batch_op.add_column(sa.Column('login_email', sa.String(length=120), nullable=True))
        batch_op.create_index('ix_users_login_email', ['login_email'], unique=True)
    with op.batch_alter_table('otp_codes') as batch_op:
        batch_op.drop_index('ix_otp_codes_phone')
        batch_op.alter_column('phone', new_column_name='sent_to', existing_type=sa.String(length=20), type_=sa.String(length=120), existing_nullable=False)
        batch_op.add_column(sa.Column('by_email', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.create_index('ix_otp_codes_sent_to', 'otp_codes', ['sent_to'], unique=False)  # after the rename above has happened


def downgrade() -> None:
    """Fails if someone has already signed up without a phone number: they'd have no account to go back to."""
    with op.batch_alter_table('otp_codes') as batch_op:
        batch_op.drop_index('ix_otp_codes_sent_to')
        batch_op.drop_column('by_email')
        batch_op.alter_column('sent_to', new_column_name='phone', existing_type=sa.String(length=120), type_=sa.String(length=20), existing_nullable=False)
    op.create_index('ix_otp_codes_phone', 'otp_codes', ['phone'], unique=False)
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_index('ix_users_login_email')
        batch_op.drop_column('login_email')
        batch_op.alter_column('phone', existing_type=sa.String(length=20), nullable=False)
