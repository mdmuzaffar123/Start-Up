"""Shared test setup: a temporary database and helpers to log in and book."""
import os
import tempfile
import unittest
from datetime import datetime, timedelta
from unittest import mock

_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
# Set TEST_DATABASE_URL to an empty PostgreSQL database to run the same tests there.
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{_tmp.name}/test.db"
os.environ["ENV"] = "dev"

from fastapi.testclient import TestClient  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.database import engine  # noqa: E402
from app.main import app  # noqa: E402
from app.services.slots import IST  # noqa: E402

# If something opened the database before the lines above, it is the real one. Never test on that.
if engine.url.database != f"{_tmp.name}/test.db" and "TEST_DATABASE_URL" not in os.environ:
    raise SystemExit("The tests would run on your own database, so they stopped.")

TOMORROW = (datetime.now(IST).date() + timedelta(days=1)).isoformat()
ADDRESS = {"label": "Home", "line": "Flat 12, Rose Apartments", "area": "Sector 62, Noida", "pincode": "201309"}
_phones = (f"+9170000{n:05d}" for n in range(100_000))
_refs = (f"test-ref-{n}" for n in range(100_000))


class ApiTest(unittest.TestCase):
    address_ids: dict[str, int] = {}

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)

    def setUp(self):
        self.auth = self.login()

    def login(self):
        phone = next(_phones)
        code = self.client.post("/auth/request-otp", json={"phone": phone}).json()["dev_code"]
        r = self.client.post("/auth/verify-otp", json={"phone": phone, "code": code})
        auth = {"Authorization": f"Bearer {r.json()['access_token']}"}
        saved = self.client.post("/addresses", json=ADDRESS, headers=auth)
        self.address_ids[auth["Authorization"]] = saved.json()["id"]
        return auth

    def pay_demo(self, auth=None, **body):
        """Pay on the development payment page, as a customer would."""
        r = self.client.post("/payments", json=body, headers=auth or self.auth)
        self.assertEqual(r.status_code, 201, r.text)
        self.client.post(r.json()["url"].removeprefix("http://testserver"))
        return self.client.post(f"/payments/{r.json()['ref']}/check", headers=auth or self.auth).json()

    def account(self, auth=None):
        return self.client.get("/account", headers=auth or self.auth).json()

    def notes(self, auth=None):
        return [n["title"] for n in self.client.get("/notifications", headers=auth or self.auth).json()]

    def body(self, auth=None, **changes):
        return {
            "items": [{"serviceId": "ac-service", "qty": 1}],
            "date": TOMORROW, "time": "11:00",
            "contactName": "Asha", "addressId": self.address_ids[(auth or self.auth)["Authorization"]],
            "paymentMethod": "later", "expectedTotal": 765, "clientRef": next(_refs),
        } | changes

    def book(self, auth=None, **changes):
        return self.client.post("/bookings", json=self.body(auth, **changes), headers=auth or self.auth)

    def act(self, code, action, auth=None, **body):
        return self.client.post(f"/bookings/{code}/{action}", json=body, headers=auth or self.auth)

    def listed(self):
        return self.client.get("/bookings", headers=self.auth).json()


class AdminTest(ApiTest):
    """Someone who is an admin, and a way to undo what a test changed."""

    def setUp(self):
        super().setUp()
        self.boss = self.login()
        self.boss_phone = self.client.get("/auth/me", headers=self.boss).json()["phone"]
        self.undo = []

    def tearDown(self):
        """Every test shares one database, so put things back."""
        for path, body in reversed(self.undo):
            self.admin("POST", path, body)

    def admin(self, method, path, body=None, auth=None, **more):
        with mock.patch.object(settings, "ADMIN_PHONES", self.boss_phone):
            return self.client.request(method, f"/admin/api{path}", json=body, headers=auth or self.boss, **more)

    def ok(self, method, path, body=None):
        r = self.admin(method, path, body)
        self.assertLess(r.status_code, 300, r.text)
        return r.json() if r.content else None

    def bad(self, path, body, status=400):
        r = self.admin("POST", path, body)
        self.assertEqual(r.status_code, status, r.text)

    def log(self):
        return [r["action"] for r in self.ok("GET", "/log")["rows"]]
