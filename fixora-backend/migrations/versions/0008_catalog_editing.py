"""Services and categories can be changed on the admin website: photos, order, and hiding them"""
from alembic import op
import sqlalchemy as sa

revision = '0008'
down_revision = '0007'
branch_labels = None
depends_on = None

# The order the app has shown them in until now.
ORDER = (
    'deep-2bhk', 'bathroom', 'sofa', 'kitchen', 'ac-service', 'tap-leak', 'bath-fitting',
    'drain-block', 'switch-socket', 'fan-install', 'light-install', 'washing-machine', 'fridge', 'furniture-assembly',
    'drill-hang', 'wood-polish', 'room-painting', 'wall-touchup', 'waterproofing', 'general-pest', 'mosquito',
    'facial', 'blow-dry', 'manicure', 'party-makeup', 'mens-grooming', 'massage',
)
POPULAR = ('bathroom', 'kitchen', 'sofa')  # were on the home screen, but only the app knew


def upgrade() -> None:
    op.create_table(
        'photos',
        sa.Column('id', sa.String(length=32), nullable=False),
        sa.Column('data', sa.LargeBinary(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('categories') as batch_op:
        batch_op.add_column(sa.Column('hidden', sa.Boolean(), nullable=False, server_default=sa.false()))
    with op.batch_alter_table('services') as batch_op:
        batch_op.add_column(sa.Column('image', sa.String(length=300), nullable=True))
        batch_op.add_column(sa.Column('sort', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('hidden', sa.Boolean(), nullable=False, server_default=sa.false()))

    services = sa.table('services', sa.column('id', sa.String), sa.column('sort', sa.Integer), sa.column('popular', sa.Boolean))
    for place, id_ in enumerate(ORDER):
        op.execute(sa.update(services).where(services.c.id == id_).values(sort=place))
    op.execute(sa.update(services).where(services.c.id.in_(POPULAR)).values(popular=True))


def downgrade() -> None:
    with op.batch_alter_table('services') as batch_op:
        batch_op.drop_column('hidden')
        batch_op.drop_column('sort')
        batch_op.drop_column('image')
    with op.batch_alter_table('categories') as batch_op:
        batch_op.drop_column('hidden')
    op.drop_table('photos')
