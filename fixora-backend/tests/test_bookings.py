"""Run from fixora-backend:  python -m unittest

Uses a temporary database, never your fixora.db.
"""
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta

from tests.base import ADDRESS, TOMORROW, ApiTest

from app.models.rules import Rules
from app.services.pricing import compute_bill, partner_payout
from app.services.slots import IST, is_bookable


RULES = Rules(visit_fee=49, gst_percent=18, platform_fee_percent=18, plus_percent=10, plus_max=400)


class PricingTest(unittest.TestCase):
    def test_matches_the_apps_bill(self):
        b = compute_bill(RULES, 3497, 400, is_plus=False)
        self.assertEqual((b.visit_fee, b.discount, b.tax, b.total), (49, 400, 566, 3712))
        b = compute_bill(RULES, 3497, 400, is_plus=True)
        self.assertEqual((b.visit_fee, b.discount, b.tax, b.total), (0, 750, 494, 3241))

    def test_follows_the_settings(self):
        other = Rules(visit_fee=0, gst_percent=5, platform_fee_percent=25, plus_percent=20, plus_max=100)
        self.assertEqual((compute_bill(other, 600, 0, False).total, compute_bill(other, 600, 0, True).total, partner_payout(other, 600)), (630, 525, 450))
        self.assertEqual(compute_bill(other, 600, 900, False).total, 1)  # something is always left to pay

    def test_worker_share_ignores_coupons(self):
        self.assertEqual(partner_payout(RULES, 599), 491)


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


class BookingApiTest(ApiTest):
    def test_create_and_read_back(self):
        r = self.book()
        self.assertEqual(r.status_code, 201, r.text)
        b = r.json()
        self.assertRegex(b["code"], r"^FIX-[2-9A-Z]{6}$")
        self.assertRegex(b["startOtp"], r"^\d{4}$")
        self.assertEqual((b["status"], b["total"], b["paymentStatus"]), ("confirmed", 765, "due"))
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
        self.assertEqual(self.listed()[0]["status"], "confirmed")

    def test_app_cannot_choose_the_price(self):
        r = self.book(expectedTotal=1)
        self.assertEqual(r.status_code, 409)
        self.assertIn("₹765", r.json()["detail"])
        self.assertEqual(self.listed(), [])

    def test_package_price_is_used(self):
        item = {"serviceId": "deep-2bhk", "package": "Premium + sofa shampoo", "qty": 1}
        r = self.book(items=[item], expectedTotal=4069)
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
        used = dict(coupon="FIXORA20", expectedTotal=623)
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
            ({"addressId": 999999}, 404),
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

    def test_someone_elses_address_is_refused(self):
        self.login()
        theirs = max(self.address_ids.values())
        self.assertEqual(self.book(addressId=theirs).status_code, 404)

    def test_booking_keeps_its_own_copy_of_the_address(self):
        b = self.book().json()
        self.assertEqual(b["address"], "Flat 12, Rose Apartments, Sector 62, Noida 201309")
        self.client.delete(f"/addresses/{self.address_ids[self.auth['Authorization']]}", headers=self.auth)
        self.assertEqual(self.listed()[0]["address"], b["address"])


class ProfileTest(ApiTest):
    def test_name_and_email(self):
        ok = self.client.patch("/auth/me", json={"name": " Asha Rao ", "email": "asha@example.com"}, headers=self.auth)
        self.assertEqual((ok.status_code, ok.json()["name"]), (200, "Asha Rao"))
        self.assertEqual(self.client.get("/auth/me", headers=self.auth).json()["email"], "asha@example.com")
        self.assertEqual(self.client.patch("/auth/me", json={"name": "Asha"}, headers=self.auth).status_code, 200)
        for bad in [{"name": "A"}, {"name": "Asha", "email": "nope"}, {"name": "x" * 81}]:
            self.assertEqual(self.client.patch("/auth/me", json=bad, headers=self.auth).status_code, 422)
        # Extra fields must not be able to change who you are.
        self.client.patch("/auth/me", json={"name": "Asha", "role": "admin", "phone": "+910"}, headers=self.auth)
        me = self.client.get("/auth/me", headers=self.auth).json()
        self.assertEqual((me["role"], me["phone"] != "+910"), ("customer", True))

    def test_addresses(self):
        def default():
            return [a["label"] for a in self.client.get("/addresses", headers=self.auth).json() if a["isDefault"]]

        home = self.client.get("/addresses", headers=self.auth).json()[0]
        office = self.client.post("/addresses", json=ADDRESS | {"label": "Office"}, headers=self.auth).json()
        self.assertEqual(default(), ["Office"])
        self.client.post(f"/addresses/{home['id']}/default", headers=self.auth)
        self.assertEqual(default(), ["Home"])
        self.client.delete(f"/addresses/{home['id']}", headers=self.auth)
        self.assertEqual(default(), ["Office"])

        stranger = self.login()
        self.assertEqual(self.client.delete(f"/addresses/{office['id']}", headers=stranger).status_code, 404)
        self.assertEqual(self.client.post(f"/addresses/{office['id']}/default", headers=stranger).status_code, 404)
        for bad in [{"pincode": "01234"}, {"pincode": "2013"}, {"line": " "}]:
            self.assertEqual(self.client.post("/addresses", json=ADDRESS | bad, headers=self.auth).status_code, 422)


if __name__ == "__main__":
    unittest.main()
