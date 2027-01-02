"""Staff logins on the admin website: who gets in, and what each person may open."""
import re
from unittest import mock

from tests.base import AdminTest

from app.api.access import AREAS
from app.core.config import settings
from app.main import app

ANYONE = {("GET", "/admin/api/me"), ("GET", "/admin/api/now"), ("GET", "/admin/api/catalog")}


def admin_routes():
    """Every address of the admin API, with something in place of its {parts}."""
    for path, methods in app.openapi()["paths"].items():
        if path.startswith("/admin/api"):
            for method in methods:
                yield method.upper(), path


class StaffTest(AdminTest):
    def setUp(self):
        super().setUp()
        self.person = self.login()
        self.phone = self.client.get("/auth/me", headers=self.person).json()["phone"]

    def hire(self, *areas, name="Meena"):
        return self.ok("POST", "/staff", {"phone": self.phone, "name": name, "areas": areas})["id"]

    def get(self, path):
        return self.admin("GET", path, auth=self.person)

    def test_every_route_has_an_area(self):
        """With only “app”, whatever isn't for that or for everyone is refused. With only “support”, the rest is."""
        allowed = {}
        id = self.hire("app")
        for area in ("app", "support"):
            self.ok("POST", f"/staff/{id}", {"name": "Meena", "areas": [area]})
            allowed[area] = set()
            for method, path in admin_routes():
                url = re.sub(r"\{\w+\}", "1", path).removeprefix("/admin/api")
                if self.admin(method, url, {} if method == "POST" else None, auth=self.person).status_code != 403:
                    allowed[area].add((method, path))
        self.assertEqual(allowed["app"] & allowed["support"], ANYONE)
        self.assertEqual({p for _, p in allowed["support"] - ANYONE},
                         {"/admin/api/support", "/admin/api/helpers/{helper_id}/{decision}", "/admin/api/tickets/{ticket_id}/reply", "/admin/api/refunds/{ref}/retry"})
        for _, path in allowed["app"] - ANYONE:
            self.assertRegex(path, r"^/admin/api/(catalog|offers|home|photos)")

    def test_hire_change_switch_off(self):
        self.assertEqual(self.get("/me").status_code, 403)
        id = self.hire("bookings", "support")
        me = self.get("/me").json()
        self.assertEqual((me["name"], me["areas"]), ("Meena", ["bookings", "support"]))
        self.assertEqual((self.get("/bookings").status_code, self.get("/customers").status_code), (200, 403))
        self.ok("POST", f"/staff/{id}", {"name": "Meena Das", "areas": ["customers"]})
        self.assertEqual((self.get("/bookings").status_code, self.get("/customers").status_code), (403, 200))
        self.ok("POST", f"/staff/{id}/off")
        self.assertEqual(self.get("/me").status_code, 403)
        self.ok("POST", f"/staff/{id}/on")
        self.assertEqual(self.get("/customers").status_code, 200)
        self.assertEqual(self.log()[:4], ["Turned Meena Das's login on", "Turned Meena Das's login off", "Changed what Meena Das may open to: Customers", "Gave Meena a login for: Bookings, Support"])

    def test_who_can_be_staff(self):
        self.hire("app")
        new = {"phone": self.phone, "name": "Meena", "areas": ["app"]}
        self.bad("/staff", new, 409)
        self.bad("/staff", new | {"phone": self.boss_phone}, 409)
        for wrong in ({"areas": []}, {"areas": ["owner"]}, {"areas": ["settings"]}, {"phone": "+15550000000"}, {"name": " "}):
            self.bad("/staff", new | {"phone": "+919000000001"} | wrong, 422)
        with mock.patch.object(settings, "DEMO_PHONES", f"{self.phone},+919000000002"):
            self.bad("/staff", new | {"phone": "+919000000002"}, 400)
            self.assertEqual(self.get("/me").status_code, 403)  # many people know a demo number's code

    def test_owner_by_email(self):
        email = "owner@example.com"
        code = self.client.post("/auth/request-otp", json={"email": email}).json()["dev_code"]
        token = self.client.post("/auth/verify-otp", json={"email": email, "code": code}).json()["access_token"]
        owner = {"Authorization": f"Bearer {token}"}
        self.assertEqual(self.admin("GET", "/me", auth=owner).status_code, 403)
        # Typing the owner's address in a profile proves nothing
        self.client.patch("/auth/me", json={"name": "Meena", "email": email}, headers=self.person)
        with mock.patch.object(settings, "ADMIN_EMAILS", " Owner@Example.com "):
            me = self.admin("GET", "/me", auth=owner).json()
            self.assertEqual((me["phone"], "owner" in me["areas"]), (email, True))
            self.assertIn(email, [o["contact"] for o in self.admin("GET", "/staff", auth=owner).json()["owners"]])
            self.assertEqual(self.get("/me").status_code, 403)

    def test_money_is_hidden(self):
        code = self.book().json()["code"]
        self.hire("bookings", "workers", "app")
        seen = self.get(f"/bookings/{code}").json()
        self.assertEqual((seen["total"], seen["payout"], seen["income"]), (765, None, None))
        self.assertEqual(self.ok("GET", f"/bookings/{code}")["income"], 157)
        for w in self.get("/workers?show=all").json()["rows"]:
            self.assertEqual((w["earned"], w["owed"]), (None, None))
        offer = self.get("/offers").json()[0]
        self.assertEqual((offer["given"], offer["sales"], offer["income"]), (None, None, None))
        now = self.get("/now").json()
        self.assertEqual((now["attention"]["toPayAmount"], now["attention"]["unpaidAmount"], now["attention"]["messages"]), (0, 0, 0))
        self.assertGreater(now["attention"]["noWorker"], 0)

    def test_visits_only_with_bookings(self):
        self.hire("support")
        self.assertEqual((self.get("/now").json()["visits"], self.get("/now").json()["attention"]["noWorker"]), ([], 0))
        self.assertEqual(set(self.get("/support").json()), {"helpers", "tickets", "refunds"})
        self.assertEqual(self.get("").status_code, 403)  # the older page shows everything

    def test_team_shows_their_work(self):
        code = self.book().json()["code"]
        id = self.hire("bookings", name="Ravi")
        self.assertEqual(self.admin("POST", f"/bookings/{code}/cancel", auth=self.person).status_code, 200)
        team = self.ok("GET", "/staff")
        row = next(s for s in team["staff"] if s["id"] == id)
        self.assertEqual((row["changes"], team["owners"][0]["contact"]), (1, self.boss_phone))
        rows = self.ok("GET", f"/log?who={row['userId']}")["rows"]
        self.assertEqual([(r["admin"], r["action"]) for r in rows], [("Ravi", f"Cancelled {code}")])

    def test_staff_cant_be_blocked(self):
        self.hire("app")
        id = self.client.get("/auth/me", headers=self.person).json()["id"]
        self.bad(f"/customers/{id}/block", {})

    def test_areas_match(self):
        from typing import get_args

        from app.schemas.staff import Area
        self.assertEqual(get_args(Area), tuple(AREAS))
