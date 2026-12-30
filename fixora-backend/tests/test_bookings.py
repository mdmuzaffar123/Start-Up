"""Run from fixora-backend:  python -m unittest

Uses a temporary database, never your fixora.db.
"""
import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta

_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}/test.db"
os.environ["ENV"] = "dev"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services.pricing import compute_bill  # noqa: E402
from app.services.slots import IST, is_bookable  # noqa: E402

TOMORROW = (datetime.now(IST).date() + timedelta(days=1)).isoformat()
_phones = (f"+9170000{n:05d}" for n in range(100_000))
_refs = (f"test-ref-{n}" for n in range(100_000))


class PricingTest(unittest.TestCase):
    def test_matches_the_apps_bill(self):
        b = compute_bill(3497, "FIXORA20", "later")
        self.assertEqual((b.discount, b.tax, b.total), (400, 557, 3654))

    def test_method_discounts(self):
        self.assertEqual(compute_bill(599, None, "upi").total, 707 - 25)
        self.assertEqual(compute_bill(599, None, "card").total, 707 - 71)
        self.assertEqual(compute_bill(5000, None, "card").method_discount, 150)


class SlotTest(unittest.TestCase):
    NOW = datetime(2026, 12, 31, 10, 30, tzinfo=IST)

    def test_rules(self):
        today = date(2026, 12, 31)
        for day, time, ok in [
            (today, "11:00", False),  # only 30 minutes away
            (today, "12:00", True),
            (today, "08:00", False),  # past
            (today, "14:00", False),  # not a slot
            (today + timedelta(days=4), "08:00", True),
            (today + timedelta(days=5), "08:00", False),
            (today - timedelta(days=1), "17:00", False),
        ]:
            with self.subTest(day=day, time=time):
                self.assertIs(is_bookable(day, time, self.NOW), ok)


class BookingApiTest(unittest.TestCase):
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
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    def body(self, **changes):
        return {
            "items": [{"serviceId": "ac-service", "qty": 1}],
            "date": TOMORROW, "time": "11:00",
            "contactName": "Asha", "address": "12 MG Road, Noida",
            "paymentMethod": "later", "expectedTotal": 707, "clientRef": next(_refs),
        } | changes

    def book(self, auth=None, **changes):
        return self.client.post("/bookings", json=self.body(**changes), headers=auth or self.auth)

    def act(self, code, action, auth=None, **body):
        return self.client.post(f"/bookings/{code}/{action}", json=body, headers=auth or self.auth)

    def listed(self):
        return self.client.get("/bookings", headers=self.auth).json()

    def test_create_and_read_back(self):
        r = self.book()
        self.assertEqual(r.status_code, 201, r.text)
        b = r.json()
        self.assertRegex(b["code"], r"^FIX-[2-9A-Z]{6}$")
        self.assertRegex(b["startOtp"], r"^\d{4}$")
        self.assertEqual((b["status"], b["total"], b["paymentStatus"]), ("confirmed", 707, "due"))
        self.assertIn("confirmed", b["history"])
        self.assertEqual(self.listed(), [b])
        self.assertEqual(self.client.get(f"/bookings/{b['code']}", headers=self.auth).json(), b)

    def test_login_required(self):
        self.assertEqual(self.client.get("/bookings").status_code, 401)
        self.assertEqual(self.client.post("/bookings", json=self.body()).status_code, 401)

    def test_other_users_cannot_see_or_change_it(self):
        code = self.book().json()["code"]
        stranger = self.login()
        self.assertEqual(self.client.get("/bookings", headers=stranger).json(), [])
        self.assertEqual(self.client.get(f"/bookings/{code}", headers=stranger).status_code, 404)
        self.assertEqual(self.act(code, "cancel", stranger).status_code, 404)
        self.assertEqual(self.act(code, "reschedule", stranger, date=TOMORROW, time="12:00").status_code, 404)
        self.assertEqual(self.act(code, "rate", stranger, rating=1).status_code, 404)
        self.assertEqual(self.act(code, "dev-advance", stranger).status_code, 404)
        self.assertEqual(self.listed()[0]["status"], "confirmed")

    def test_app_cannot_choose_the_price(self):
        r = self.book(expectedTotal=1)
        self.assertEqual(r.status_code, 409)
        self.assertIn("₹707", r.json()["detail"])
        self.assertEqual(self.listed(), [])

    def test_package_price_is_used(self):
        item = {"serviceId": "deep-2bhk", "package": "Premium + sofa shampoo", "qty": 1}
        r = self.book(items=[item], expectedTotal=3399 + 612)
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["items"][0]["price"], 3399)

    def test_retry_does_not_double_book(self):
        body = self.body()
        first, again = (self.client.post("/bookings", json=body, headers=self.auth).json() for _ in range(2))
        self.assertEqual(first["code"], again["code"])
        self.assertEqual(len(self.listed()), 1)

    def test_simultaneous_taps_do_not_double_book(self):
        body = self.body()
        with ThreadPoolExecutor(8) as pool:
            rs = list(pool.map(lambda _: self.client.post("/bookings", json=body, headers=self.auth), range(8)))
        self.assertEqual({r.status_code for r in rs}, {201})
        self.assertEqual(len({r.json()["code"] for r in rs}), 1)
        self.assertEqual(len(self.listed()), 1)

    def test_coupon_is_for_the_first_booking_only(self):
        used = dict(coupon="FIXORA20", expectedTotal=565)
        first = self.book(**used)
        self.assertEqual(first.status_code, 201, first.text)
        self.assertEqual(self.book(**used).status_code, 400)
        self.act(first.json()["code"], "cancel")
        self.assertEqual(self.book(**used).status_code, 201)
        self.assertEqual(self.book(coupon="FREE").status_code, 400)

    def test_bad_requests(self):
        for changes, status in [
            ({"items": []}, 422),
            ({"items": [{"serviceId": "ac-service", "qty": 0}]}, 422),
            ({"items": [{"serviceId": "ac-service", "qty": -5}]}, 422),
            ({"items": [{"serviceId": "nope", "qty": 1}]}, 400),
            ({"items": [{"serviceId": "ac-service", "package": "nope", "qty": 1}]}, 400),
            ({"date": "2020-01-01"}, 400),
            ({"time": "03:00"}, 400),
            ({"address": "   "}, 422),
            ({"paymentMethod": "gold"}, 422),
        ]:
            with self.subTest(changes=changes):
                self.assertEqual(self.book(**changes).status_code, status)

    def test_cancel_and_reschedule(self):
        code = self.book().json()["code"]
        moved = self.act(code, "reschedule", date=TOMORROW, time="16:00")
        self.assertEqual((moved.status_code, moved.json()["time"]), (200, "16:00"))
        self.assertEqual(self.act(code, "reschedule", date="2020-01-01", time="16:00").status_code, 400)
        self.assertEqual(self.act(code, "cancel").json()["status"], "cancelled")
        self.assertEqual(self.act(code, "cancel").status_code, 409)
        self.assertEqual(self.act(code, "reschedule", date=TOMORROW, time="17:00").status_code, 409)

    def test_job_from_start_to_rating(self):
        code = self.book().json()["code"]
        self.assertEqual(self.act(code, "rate", rating=5).status_code, 409)
        for expected in ["assigned", "on_the_way", "in_progress", "completed"]:
            r = self.act(code, "dev-advance").json()
            self.assertEqual(r["status"], expected)
            self.assertIn(expected, r["history"])
            if expected == "on_the_way":
                self.assertEqual(self.act(code, "cancel").status_code, 409)
        self.assertEqual(self.act(code, "dev-advance").status_code, 409)
        self.assertEqual(self.act(code, "rate", rating=6).status_code, 422)
        self.assertEqual(self.act(code, "rate", rating=4, tags=["Polite"], review="Good").json()["rating"], 4)


if __name__ == "__main__":
    unittest.main()
