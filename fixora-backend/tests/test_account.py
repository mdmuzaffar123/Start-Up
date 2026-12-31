"""Notifications, support, the admin API and map positions."""
import unittest
from datetime import timedelta
from unittest import mock

from tests.base import ADDRESS, ApiTest
from tests.test_partner import WORKER

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.partner import Partner
from app.services.geo import distance_km, eta_minutes

NOIDA = {"lat": 28.6280, "lng": 77.3649}
NEARBY = {"lat": 28.6400, "lng": 77.3700}
MUMBAI = {"lat": 19.0760, "lng": 72.8777}


class GeoTest(unittest.TestCase):
    def test_distance(self):
        self.assertAlmostEqual(distance_km(*NOIDA.values(), *MUMBAI.values()), 1160, delta=15)
        self.assertEqual(distance_km(*NOIDA.values(), *NOIDA.values()), 0)
        self.assertEqual((eta_minutes(0), eta_minutes(5)), (1, 20))


class MapTest(ApiTest):
    def setUp(self):
        super().setUp()
        self.worker = self.login()
        self.w("/register", **WORKER)
        self.w("/dev-approve")
        saved = self.client.post("/addresses", json=ADDRESS | NOIDA, headers=self.auth).json()
        self.assertEqual((saved["lat"], saved["lng"]), tuple(NOIDA.values()))
        self.address_ids[self.auth["Authorization"]] = saved["id"]
        self.b = self.book().json()

    def w(self, path, **body):
        return self.client.post(f"/partner{path}", json=body, headers=self.worker)

    def open_job(self):
        jobs = self.client.get("/partner/jobs", headers=self.worker).json()["open"]
        return next((j for j in jobs if j["code"] == self.b["code"]), None)

    def location(self):
        return self.client.get(f"/bookings/{self.b['code']}", headers=self.auth).json()["proLocation"]

    def test_only_nearby_jobs_are_offered(self):
        self.assertIsNone(self.open_job()["distanceKm"])
        self.assertEqual(self.w("/location", **NEARBY).status_code, 204)
        job = self.open_job()
        self.assertEqual(job["distanceKm"], 1)
        self.assertNotIn("lat", job)  # the exact place stays private
        self.w("/location", **MUMBAI)
        self.assertIsNone(self.open_job())
        self.assertEqual(self.w(f"/jobs/{self.b['code']}/accept").status_code, 409)

    def test_customer_sees_the_worker_only_on_the_way(self):
        self.w("/location", **NEARBY)
        mine = self.w(f"/jobs/{self.b['code']}/accept").json()
        self.assertEqual((mine["lat"], mine["lng"]), tuple(NOIDA.values()))
        self.assertIsNone(self.location())
        self.w(f"/jobs/{self.b['code']}/set-off")
        seen = self.location()
        self.assertEqual((seen["lat"], seen["distanceKm"]), (NEARBY["lat"], 1.4))
        self.assertGreater(seen["etaMinutes"], 0)
        with SessionLocal() as db:  # an old position would be misleading
            for p in db.query(Partner):
                if p.located_at:
                    p.located_at -= timedelta(minutes=10)
            db.commit()
        self.assertIsNone(self.location())
        self.w("/location", **NEARBY)
        self.w(f"/jobs/{self.b['code']}/start", startCode=self.b["startOtp"])
        self.assertIsNone(self.location())

    def test_bad_positions(self):
        self.assertEqual(self.w("/location", lat=91, lng=0).status_code, 422)
        self.assertEqual(self.client.post("/addresses", json=ADDRESS | {"lat": 1}, headers=self.auth).status_code, 422)
        self.assertEqual(self.client.post("/partner/location", json=NOIDA, headers=self.auth).status_code, 404)


class MessagesTest(ApiTest):
    def test_notifications(self):
        code = self.book().json()["code"]
        self.assertEqual((self.notes(), self.account()["unread"]), (["Booking confirmed"], 1))
        self.assertEqual(self.notes(self.login()), [])
        self.client.post("/notifications/read", headers=self.auth)
        self.assertEqual(self.account()["unread"], 0)
        self.assertIn(code, self.client.get("/notifications", headers=self.auth).json()[0]["link"])

    def test_support_request_and_reply(self):
        ask = lambda **b: self.client.post("/support", json={"topic": "Refund", "message": "Where is my refund?"} | b, headers=self.auth)
        self.assertEqual(ask(bookingCode="FIX-NOPE").status_code, 400)
        ticket = ask(bookingCode=self.book().json()["code"]).json()
        phone = self.client.get("/auth/me", headers=self.auth).json()["phone"]
        self.assertEqual(self.client.get("/admin/api", headers=self.auth).status_code, 403)
        self.assertEqual(self.client.get("/admin/api").status_code, 401)
        with mock.patch.object(settings, "ADMIN_PHONES", phone):
            seen = self.client.get("/admin/api", headers=self.auth).json()
            self.assertIn(ticket["id"], [t["id"] for t in seen["tickets"]])
            self.client.post(f"/admin/api/tickets/{ticket['id']}/reply", json={"reply": "On its way."}, headers=self.auth)
        mine = self.client.get("/support", headers=self.auth).json()[0]
        self.assertEqual((mine["status"], mine["reply"]), ("answered", "On its way."))
        self.assertIn("Support replied", self.notes())
        self.assertEqual(self.client.get("/support", headers=self.login()).json(), [])

    def test_admin_approves_workers(self):
        worker = self.login()
        self.client.post("/partner/register", json=WORKER, headers=worker)
        ids = {k: self.client.get("/auth/me", headers=a).json() for k, a in (("admin", self.auth), ("worker", worker))}
        path = f"/admin/api/partners/{ids['worker']['id']}/approve"
        self.assertEqual(self.client.post(path, headers=worker).status_code, 403)
        with mock.patch.object(settings, "ADMIN_PHONES", ids["admin"]["phone"]):
            self.assertEqual(self.client.post(path, headers=self.auth).json()["status"], "approved")
        self.assertEqual(self.client.get("/partner/jobs", headers=worker).status_code, 200)
        self.assertIn("You're approved", self.notes(worker))

    def test_admin_page_loads(self):
        r = self.client.get("/admin")
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("innerHTML", r.text)
