"""What has to hold before this runs on a live server."""
import unittest
from datetime import datetime, timezone

from tests.base import ApiTest

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from pydantic import ValidationError
from sqlalchemy import create_engine, func, inspect, select, text

from app.core.config import Settings
from app.core.database import Base, SessionLocal, engine, how_to_connect
from app.db.migrate import alembic_config, prepare_database
from app.models.user import User

SECRET = "k3Jq9" * 8
POSTGRES = "postgresql://u:p@db/fixora"


class SettingsTest(unittest.TestCase):
    def make(self, **values):
        return Settings(_env_file=None, **values)

    def test_live_server_refuses_unsafe_settings(self):
        safe = {"ENV": "prod", "JWT_SECRET": SECRET, "DATABASE_URL": POSTGRES}
        self.make(**safe)
        for bad in [
            {"JWT_SECRET": "change-me-please-use-a-long-random-string"},
            {"JWT_SECRET": "short"},
            {"DATABASE_URL": "sqlite:///./fixora.db"},
            {"ENV": "production"},
            {"TWILIO_ACCOUNT_SID": "AC1"},
            {"RAZORPAY_KEY_ID": "rzp_test_1"},
            {"WHATSAPP_TOKEN": "EAA1"},
            {"BREVO_API_KEY": "xkeysib-1"},
            {"GOOGLE_CLIENT_ID": "id-1"},
            {"WHATSAPP_TOKEN": "EAA1", "WHATSAPP_PHONE_ID": "+91 98765 43210"},
            {"DEMO_PHONES": "+916000000001"},
            {"DEMO_PHONES": "+916000000001", "DEMO_CODE": "123456", "ADMIN_PHONES": "+916000000001"},
        ]:
            with self.assertRaises(ValidationError) as caught:
                self.make(**(safe | bad))
            self.assertNotIn(SECRET, str(caught.exception))  # it ends up in the server's log

    def test_database_addresses(self):
        for given in ("postgres://u:p@db/x", "postgresql://u:p@db/x"):
            self.assertEqual(self.make(DATABASE_URL=given).DATABASE_URL, "postgresql+pg8000://u:p@db/x")

    def test_spaces_in_pasted_values(self):
        made = self.make(BREVO_API_KEY=" xkey\r\nsib-1\n", EMAIL_FROM="a@example.com ", DATABASE_URL=f"{POSTGRES}\n")
        self.assertEqual((made.BREVO_API_KEY, made.EMAIL_FROM), ("xkeysib-1", "a@example.com"))
        self.assertTrue(made.DATABASE_URL.endswith("db/fixora"))

    def test_neon_address(self):
        given = "postgresql://u:p@ep-cool-sun-a1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
        url, options = how_to_connect(self.make(DATABASE_URL=given).DATABASE_URL)
        self.assertEqual(url.render_as_string(False), "postgresql+pg8000://u:p@ep-cool-sun-a1.ap-southeast-1.aws.neon.tech/neondb")
        self.assertTrue(options["connect_args"]["ssl_context"].check_hostname)
        self.assertNotIn("connect_args", how_to_connect("postgresql+pg8000://u:p@db/x")[1])


class MigrationTest(ApiTest):
    def differences(self, engine):
        with engine.connect() as conn:
            return compare_metadata(MigrationContext.configure(conn), Base.metadata)

    def test_migrations_match_the_models(self):
        self.assertEqual(self.differences(engine), [])
        prepare_database(engine)  # running them again changes nothing

    def test_database_from_before_migrations_is_kept(self):
        old = create_engine("sqlite://")
        with old.begin() as c:
            command.upgrade(alembic_config(c), "0001")
            c.execute(text("DROP TABLE alembic_version"))
            c.execute(text("INSERT INTO users (phone, name, email, role, created_at) VALUES ('+911','','','customer','2026-01-01')"))
        prepare_database(old)
        self.assertIn("alembic_version", inspect(old).get_table_names())
        self.assertEqual(self.differences(old), [])
        with old.connect() as c:
            self.assertEqual(c.scalar(text("SELECT count(*) FROM users")), 1)

    def test_times_are_stored_as_utc(self):
        with SessionLocal() as db:
            newest = db.scalar(select(func.max(User.created_at)))
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        self.assertLess(abs((now - newest).total_seconds()), 60)
