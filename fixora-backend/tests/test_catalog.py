"""Changing services, prices, photos and categories on the admin website, and what customers then see."""
from unittest import mock

from tests.base import AdminTest
from tests.test_partner import WORKER

from app.core.config import settings
from app.db.seed import CATEGORIES, SERVICES

JPEG = b"\xff\xd8\xff\xe0" + b"photo" * 40 + b"\xff\xd9"
CLEANING = {"categorySlug": "cleaning", "name": "Window cleaning", "durationLabel": "45 min", "meta": "Up to 8 windows", "price": 399, "included": ["Glass", "Frames"]}


class CatalogTest(AdminTest):
    def service(self, id):
        return next(s for s in self.ok("GET", "/catalog")["services"] if s["id"] == id)

    def form(self, id, **changes):
        """The service as the website's form would send it back."""
        s = self.service(id)
        keep = ("categorySlug", "name", "durationLabel", "meta", "price", "strike", "included", "packages", "popular", "image")
        return {k: s[k] for k in keep} | changes

    def edit(self, id, **changes):
        self.undo.append((f"/catalog/services/{id}", self.form(id)))
        self.ok("POST", f"/catalog/services/{id}", self.form(id, **changes))

    def add(self, **changes):
        id = self.ok("POST", "/catalog/services", CLEANING | changes)["id"]
        self.undo.append((f"/catalog/services/{id}/hide", {}))
        return id

    def shown(self, path="/catalog/services"):
        return {s.get("id") or s["slug"]: s for s in self.client.get(path).json()}

    def test_only_admins(self):
        for path in ("/catalog/services", "/catalog/services/sofa", "/catalog/services/sofa/hide", "/catalog/prices", "/catalog/order/services",
                     "/catalog/categories", "/catalog/categories/ac", "/catalog/categories/ac/hide", "/photos"):
            self.assertEqual(self.admin("POST", path, {}, self.auth).status_code, 403, path)
        self.assertEqual(self.admin("GET", "/catalog", auth=self.auth).status_code, 403)

    def test_starts_with_what_the_app_had(self):
        out = self.ok("GET", "/catalog")
        self.assertEqual([s["id"] for s in out["services"] if s["builtIn"]], [s["id"] for s in SERVICES])
        self.assertEqual([c["slug"] for c in out["categories"] if c["builtIn"]], [c[0] for c in CATEGORIES])
        self.assertEqual({s["id"] for s in out["services"] if s["popular"] and s["builtIn"]}, {"deep-2bhk", "bathroom", "sofa", "kitchen", "ac-service", "tap-leak"})
        # The form accepts every service as it is.
        for s in SERVICES:
            self.ok("POST", f"/catalog/services/{s['id']}", self.form(s["id"]))
        self.assertFalse([a for a in self.log() if a.startswith("Changed Deep")])  # nothing changed, so nothing to record

    # --- Services

    def test_new_service_can_be_booked(self):
        id = self.add(popular=True)
        self.assertRegex(id, r"^window-cleaning-[0-9a-f]{6}$")
        s = self.shown()[id]
        self.assertEqual((s["price"], s["rating"], s["icon"], s["tint"], s["popular"], s["image"]), (399, 0, "broom", "clean", True, None))
        self.assertEqual(self.client.get("/catalog/services").json()[-1]["id"], id)
        # 399 + 49 visit fee, + 18% GST
        r = self.book(items=[{"serviceId": id, "qty": 1}], expectedTotal=529)
        self.assertEqual(r.status_code, 201, r.text)
        self.assertRegex(self.ok("POST", "/catalog/services", CLEANING | {"name": "खिड़की सफाई"})["id"], r"^new-[0-9a-f]{6}$")
        self.undo.append((f"/catalog/services/{self.ok('GET', '/catalog')['services'][-1]['id']}/hide", {}))

    def test_price_change(self):
        old = self.book().json()
        self.undo.append(("/catalog/prices", {"prices": {"ac-service": 599}}))
        self.ok("POST", "/catalog/prices", {"prices": {"ac-service": 699, "sofa": 1099}})
        self.assertEqual(self.shown()["ac-service"]["price"], 699)
        self.assertEqual(self.log()[0], "Changed the price of AC service & gas refill from ₹599 to ₹699")
        r = self.book(time="12:00")
        self.assertEqual(r.status_code, 409)  # the app still showed the old price
        self.assertIn("₹883", r.json()["detail"])
        self.assertEqual(self.book(time="12:00", expectedTotal=883).status_code, 201)
        self.assertEqual(next(b for b in self.listed() if b["code"] == old["code"])["total"], 765)
        for prices in ({"deep-2bhk": 100}, {"nope": 100}, {"sofa": 0}, {}):
            self.assertGreaterEqual(self.admin("POST", "/catalog/prices", {"prices": prices}).status_code, 400, prices)
        self.assertEqual(self.shown()["sofa"]["price"], 1099)

    def test_price_above_the_old_price(self):
        self.undo.append(("/catalog/services/wood-polish", self.form("wood-polish")))
        self.ok("POST", "/catalog/prices", {"prices": {"wood-polish": 1899}})
        self.assertIsNone(self.shown()["wood-polish"]["strike"])
        self.bad("/catalog/services/wood-polish", self.form("wood-polish", strike=1899))

    def test_packages_set_the_price(self):
        packs = [{"name": "One sofa", "desc": "", "price": 800}, {"name": "Two sofas", "desc": "Both", "price": 1500}]
        self.edit("sofa", packages=packs, price=1)
        self.assertEqual(self.shown()["sofa"]["price"], 800)
        for package, total, status in (("Two sofas", 1828, 201), ("Three sofas", 1828, 400)):
            r = self.book(items=[{"serviceId": "sofa", "package": package, "qty": 1}], expectedTotal=total)
            self.assertEqual(r.status_code, status, r.text)
        self.bad("/catalog/services/sofa", self.form("sofa", packages=[packs[0], packs[0] | {"name": "one SOFA"}]), 422)

    def test_refuses_what_the_app_cannot_show(self):
        for wrong in ({"name": " "}, {"included": []}, {"price": None}, {"price": -5}, {"image": "https://example.com/a.jpg"}):
            self.bad("/catalog/services", CLEANING | wrong, 422)
        self.bad("/catalog/services", CLEANING | {"categorySlug": "nope"}, 404)
        self.bad("/catalog/services", CLEANING | {"image": f"/photos/{'0' * 32}.jpg"})
        self.bad("/catalog/categories", {"label": "Garden", "icon": "rocket", "tint": "clean"}, 422)
        self.bad("/catalog/categories", {"label": "Garden", "icon": "home", "tint": "pink"}, 422)

    def test_hiding_a_service(self):
        id = self.add()
        booked = self.book(items=[{"serviceId": id, "qty": 1}], expectedTotal=529).json()
        self.ok("POST", f"/catalog/services/{id}/hide")
        self.assertNotIn(id, self.shown())
        self.assertTrue(self.shown("/catalog/services?hidden=true")[id]["hidden"])
        self.assertEqual(self.client.get(f"/catalog/services/{id}").status_code, 404)
        self.assertEqual(self.book(items=[{"serviceId": id, "qty": 1}], expectedTotal=529, time="12:00").status_code, 400)
        # The booking already made still finds a worker.
        pro = self.login()
        self.client.post("/partner/register", json=WORKER | {"trades": ["cleaning"]}, headers=pro)
        self.client.post("/partner/dev-approve", headers=pro)
        self.assertEqual(self.client.post(f"/partner/jobs/{booked['code']}/accept", headers=pro).status_code, 200)
        self.ok("POST", f"/catalog/services/{id}/show")
        self.assertIn(id, self.shown())
        self.assertEqual([a.split()[0] for a in self.log()[:2]], ["Showed", "Hid"])

    def test_ratings_come_from_customers(self):
        one, other = self.add(), self.add()
        stars = lambda id: [(s["rating"], s["reviews"]) for s in (self.shown()[id], self.client.get(f"/catalog/services/{id}").json(), self.service(id))]
        self.assertEqual(stars(one), [(0, 0)] * 3)  # the app says "New"
        pro = self.login()
        self.client.post("/partner/register", json=WORKER | {"trades": ["cleaning"]}, headers=pro)
        self.client.post("/partner/dev-approve", headers=pro)

        def job(items, total, rating):
            r = self.book(items=items, expectedTotal=total)
            self.assertEqual(r.status_code, 201, r.text)
            code = r.json()["code"]
            for step, body in (("accept", {}), ("set-off", {}), ("start", {"startCode": r.json()["startOtp"]}), ("complete", {"paymentCollected": True})):
                done = self.client.post(f"/partner/jobs/{code}/{step}", json=body, headers=pro)
                self.assertEqual(done.status_code, 200, done.text)
            if rating:
                self.assertEqual(self.client.post(f"/bookings/{code}/rate", json={"rating": rating, "tags": [], "review": ""}, headers=self.auth).status_code, 200)

        job([{"serviceId": one, "qty": 1}], 529, None)
        self.assertEqual(stars(one), [(0, 0)] * 3)  # done, but not rated
        job([{"serviceId": one, "qty": 1}, {"serviceId": other, "qty": 1}], 999, 5)
        job([{"serviceId": one, "qty": 1}], 529, 4)
        job([{"serviceId": one, "qty": 1}], 529, 4)
        self.assertEqual(stars(one), [(4.3, 3)] * 3)
        self.assertEqual(stars(other), [(5, 1)] * 3)

    def test_no_made_up_ratings(self):
        self.assertFalse([s["id"] for s in SERVICES if "rating" in s or "reviews" in s])

    def test_order(self):
        ids = [s["id"] for s in self.client.get("/catalog/services?category=cleaning").json()]
        everything = list(self.shown())
        self.undo.append(("/catalog/order/services", {"ids": ids}))
        self.ok("POST", "/catalog/order/services", {"ids": ids[::-1]})
        self.assertEqual([s["id"] for s in self.client.get("/catalog/services?category=cleaning").json()], ids[::-1])
        self.assertEqual([i for i in self.shown() if i not in ids], [i for i in everything if i not in ids])
        self.bad("/catalog/order/services", {"ids": [ids[0], ids[0]]})
        self.bad("/catalog/order/people", {"ids": ids}, 404)

    # --- Categories

    def test_categories(self):
        body = {"label": "Gardening", "icon": "home", "tint": "pest"}
        slug = self.ok("POST", "/catalog/categories", body)["id"]
        self.undo.append((f"/catalog/categories/{slug}/hide", {}))
        self.assertEqual(list(self.shown("/catalog/categories"))[-1], slug)
        self.bad("/catalog/categories", body | {"label": "gardening"})
        id = self.add(categorySlug=slug, name="Lawn mowing")
        self.ok("POST", f"/catalog/categories/{slug}", body | {"label": "Garden care"})
        answer = self.client.post("/assistant", json={"message": "do you do garden care"}).json()
        self.assertIn("Lawn mowing", str(answer))
        self.ok("POST", f"/catalog/categories/{slug}/hide")
        self.assertNotIn(slug, self.shown("/catalog/categories"))
        self.assertNotIn(id, self.shown())
        self.assertTrue(self.shown("/catalog/services?hidden=true")[id]["hidden"])
        self.assertNotIn("Lawn mowing", str(self.client.post("/assistant", json={"message": "lawn mowing"}).json()))

    # --- Photos

    def test_photo(self):
        def send(data, auth=None):
            with mock.patch.object(settings, "ADMIN_PHONES", self.boss_phone):
                return self.client.post("/admin/api/photos", content=data, headers=(auth or self.boss) | {"Content-Type": "image/jpeg"})

        path = send(JPEG).json()["path"]
        self.assertEqual(send(JPEG).json()["path"], path)
        r = self.client.get(path)
        self.assertEqual((r.content, r.headers["content-type"]), (JPEG, "image/jpeg"))
        self.edit("sofa", image=path)
        self.assertEqual(self.shown()["sofa"]["image"], path)
        for wrong, status in ((b"<svg onload=alert(1)>", 400), (JPEG[:-2], 400), (b"", 400), (b"\xff\xd8\xff" + b"0" * 1_000_000 + b"\xff\xd9", 413)):
            self.assertEqual(send(wrong).status_code, status)
        self.assertEqual(send(JPEG, self.auth).status_code, 403)
        self.assertEqual(self.client.get(f"/photos/{'1' * 32}.jpg").status_code, 404)
