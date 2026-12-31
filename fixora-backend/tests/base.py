"""Shared test setup: a temporary database and helpers to log in and book."""
import os
import tempfile
import unittest
from datetime import datetime, timedelta

_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}/test.db"
os.environ["ENV"] = "dev"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services.slots import IST  # noqa: E402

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

    def body(self, auth=None, **changes):
        return {
            "items": [{"serviceId": "ac-service", "qty": 1}],
            "date": TOMORROW, "time": "11:00",
            "contactName": "Asha", "addressId": self.address_ids[(auth or self.auth)["Authorization"]],
            "paymentMethod": "later", "expectedTotal": 707, "clientRef": next(_refs),
        } | changes

    def book(self, auth=None, **changes):
        return self.client.post("/bookings", json=self.body(auth, **changes), headers=auth or self.auth)

    def act(self, code, action, auth=None, **body):
        return self.client.post(f"/bookings/{code}/{action}", json=body, headers=auth or self.auth)

    def listed(self):
        return self.client.get("/bookings", headers=self.auth).json()
