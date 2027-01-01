"""Offers and the app's home page, as the admin website changes them and customers then see them."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

from tests.base import AdminTest
from tests.test_catalog import JPEG
from tests.test_partner import WORKER

from app.core.database import engine
from app.db.seed_home import HOME
from app.services.slots import IST

AC, CLEANING = [{"serviceId": "ac-service", "qty": 1}], [{"serviceId": "bathroom", "qty": 1}]  # ₹599 and ₹499


def day(n: int) -> str:
    return (datetime.now(IST).date() + timedelta(days=n)).isoformat()


class OffersTest(AdminTest):
    test_names = iter(f"TEST{n}" for n in range(1000))

    def offer(self, code=None, **terms):
        code = code or next(self.test_names)
        self.ok("POST", "/offers", {"code": code, **terms})
        self.undo.append((f"/offers/{code}/pause", {}))
        return code

    def row(self, code):
        return next(r for r in self.ok("GET", "/offers") if r["code"] == code)

    def mine(self, auth=None):
        return {c["code"]: c for c in self.client.get("/coupons", headers=auth or self.auth).json()}

    def no(self, reason, **body):
        r = self.book(**body)
        self.assertEqual(r.status_code, 400, r.text)
        self.assertIn(reason, r.json()["detail"])

    def yes(self, total, **body):
        r = self.book(**{"expectedTotal": total} | body)
        self.assertEqual(r.status_code, 201, r.text)
        return r.json()

    # --- Offers

    def test_only_admins(self):
        for path in ("/offers", "/offers/FIXORA20", "/offers/FIXORA20/pause", "/home/order", "/home/sections", "/home/sections/new", "/home/sections/new/hide"):
            self.assertEqual(self.admin("POST", path, {}, self.auth).status_code, 403, path)
        for path in ("/offers", "/home"):
            self.assertEqual(self.admin("GET", path, auth=self.auth).status_code, 403, path)

    def test_the_first_booking_offer_works_as_before(self):
        self.assertEqual(self.mine()["FIXORA20"]["title"], "20% off your first booking")
        self.assertEqual(self.mine()["FIXORA20"]["detail"], "Up to ₹400")
        b = self.yes(623, coupon="fixora20 ")
        self.assertEqual((b["coupon"], b["discount"]), ("FIXORA20", 120))
        self.assertNotIn("FIXORA20", self.mine())
        self.assertIn("FIXORA20", {c["code"] for c in self.client.get("/coupons").json()})  # logged out

    def test_percent_and_amount(self):
        code = self.offer(percent=10, maxOff=50)
        self.yes(706, coupon=code)  # 599 + 49 - 50, and GST
        code = self.offer(amount=100)
        self.assertEqual(self.mine()[code]["title"], "₹100 off")
        b = self.yes(647, coupon=code)  # 548 + 99 GST
        self.assertEqual(b["discount"], 100)
        self.assertEqual(self.book(coupon=code, expectedTotal=1).status_code, 409)

    def test_never_free(self):
        """Even the biggest discount leaves something to pay, and never more than the services cost."""
        code = self.offer(amount=5000)
        b = self.yes(58, coupon=code)  # only the visit fee and its GST
        self.assertEqual(b["discount"], 599)
        self.pay_demo(purpose="plus", plan="12m", method="online")
        self.assertEqual(self.yes(1, coupon=code)["discount"], 598)

    def test_category_and_smallest_order(self):
        code = self.offer(amount=100, categorySlug="ac", minSpend=600)
        self.assertEqual((self.mine()[code]["title"], self.mine()[code]["detail"]), ("₹100 off AC & appliance", "On ₹600 or more"))
        self.no("only for AC & appliance", coupon=code, items=CLEANING)
        self.no("₹600 or more", coupon=code, items=AC + CLEANING)  # cleaning doesn't count towards it
        two = [{"serviceId": "ac-service", "qty": 2}]
        self.yes(1353, coupon=code, items=two)  # 1198 + 49 - 100 = 1147, and 206 GST
        self.undo.append(("/catalog/categories/ac/show", {}))
        self.ok("POST", "/catalog/categories/ac/hide", {})
        self.assertNotIn(code, self.mine())

    def test_percent_only_counts_its_category(self):
        code = self.offer(percent=50, categorySlug="ac")
        b = self.yes(999, coupon=code, items=AC + CLEANING)  # 1098 + 49 - 300 = 847, and 152 GST
        self.assertEqual(b["discount"], 300)

    def test_dates(self):
        later, over, now = self.offer(amount=10, startsOn=day(1)), self.offer(amount=10, endsOn=day(-1)), self.offer(amount=10, startsOn=day(0), endsOn=day(0))
        self.assertEqual([self.row(c)["state"] for c in (later, over, now)], ["planned", "ended", "running"])
        self.assertEqual({later, over, now} & set(self.mine()), {now})
        self.no("starts on", coupon=later)
        self.no("has ended", coupon=over)
        self.yes(753, coupon=now)

    def test_limits_and_cancelling(self):
        code = self.offer(amount=10, perCustomer=1, totalUses=2)
        first = self.yes(753, coupon=code)
        self.no("already used", coupon=code)
        self.assertNotIn(code, self.mine())
        self.act(first["code"], "cancel")
        self.yes(753, coupon=code)
        other, third = self.login(), self.login()
        self.assertEqual(self.book(other, coupon=code, expectedTotal=753).status_code, 201)
        r = self.book(third, coupon=code, expectedTotal=753)
        self.assertIn("used up", r.json()["detail"])
        self.assertEqual((self.row(code)["state"], self.row(code)["uses"]), ("used_up", 2))

    def test_one_use_even_when_asked_at_once(self):
        code = self.offer(amount=10, totalUses=1)
        people = [self.login() for _ in range(4)]
        bodies = [(a, self.body(a, coupon=code, expectedTotal=753)) for a in people]
        with ThreadPoolExecutor(4) as pool:
            got = list(pool.map(lambda x: self.client.post("/bookings", json=x[1], headers=x[0]).status_code, bodies))
        if engine.dialect.name == "postgresql":  # SQLite, used for development, has no row locks
            self.assertEqual(sorted(got), [201, 400, 400, 400])
        self.assertGreaterEqual(got.count(201), 1)

    def test_same_request_at_once_with_an_offer(self):
        body = self.body(coupon="FIXORA20", expectedTotal=623)
        with ThreadPoolExecutor(6) as pool:
            rs = list(pool.map(lambda _: self.client.post("/bookings", json=body, headers=self.auth), range(6)))
        self.assertEqual({r.status_code for r in rs}, {201})
        self.assertEqual(len({r.json()["code"] for r in rs}), 1)

    def test_secret_code(self):
        code = self.offer(amount=10, listed=False)
        self.assertNotIn(code, self.mine())
        self.assertEqual(self.client.get(f"/coupons/{code.lower()}", headers=self.auth).json()["code"], code)
        self.assertEqual(self.client.get("/coupons/WRONG").status_code, 400)

    def test_turn_off_and_edit(self):
        code = self.offer(amount=10)
        self.ok("POST", f"/offers/{code}/pause", {})
        self.assertEqual(self.row(code)["state"], "paused")
        self.no("isn't valid", coupon=code)
        self.ok("POST", f"/offers/{code}/resume", {})
        self.ok("POST", f"/offers/{code}", {"percent": 10, "endsOn": day(3)})
        self.assertEqual((self.row(code)["percent"], self.row(code)["amount"], self.row(code)["endsOn"]), (10, None, day(3)))
        self.assertEqual(self.log()[:2], [f"Changed the offer {code}: discount, last day", f"Turned the offer {code} on"])
        self.assertEqual(self.ok("GET", "/log")["rows"][0]["link"], f"/offers/{code}")

    def test_bad_offers(self):
        self.bad("/offers", {"code": "FIXORA20", "amount": 10}, 409)
        for body in ({"code": "AB", "amount": 10}, {"code": "A B C", "amount": 10}, {"code": "NEITHER"}, {"code": "BOTH1", "amount": 10, "percent": 10},
                     {"code": "ALL", "percent": 100}, {"code": "MINUS", "amount": -5}, {"code": "DATES", "amount": 5, "startsOn": day(2), "endsOn": day(1)}):
            self.bad("/offers", body, 422)
        self.bad("/offers", {"code": "NOWHERE", "amount": 10, "categorySlug": "moon"}, 404)
        self.bad("/offers/NOPE", {"amount": 10}, 404)

    def test_what_an_offer_brought(self):
        code = self.offer(amount=100)
        b = self.yes(647, coupon=code)
        worker = self.login()
        self.client.post("/partner/register", json=WORKER, headers=worker)
        self.client.post("/partner/dev-approve", headers=worker)
        for step in ("accept", "set-off"):
            self.assertEqual(self.client.post(f"/partner/jobs/{b['code']}/{step}", headers=worker).status_code, 200)
        pin = self.client.get(f"/bookings/{b['code']}", headers=self.auth).json()["startOtp"]
        self.client.post(f"/partner/jobs/{b['code']}/start", json={"startCode": pin}, headers=worker)
        r = self.client.post(f"/partner/jobs/{b['code']}/complete", json={"paymentCollected": True}, headers=worker)
        self.assertEqual(r.status_code, 200, r.text)
        row = self.row(code)
        # Of ₹647: ₹99 GST and ₹491 for the worker, so Fixora keeps ₹57.
        self.assertEqual([row[k] for k in ("uses", "jobs", "given", "sales", "income")], [1, 1, 100, 647, 57])

    # --- Home page

    def home(self):
        out = self.client.get("/home").json()
        return out["greeting"], {s["id"]: s for s in out["sections"]}

    def section(self, id):
        return next(s for s in self.ok("GET", "/home") if s["id"] == id)

    def change(self, id, content=None, **more):
        s = self.section(id)
        keep = {k: s[k] for k in ("title", "note", "content")}
        self.undo.append((f"/home/sections/{id}", keep))
        self.ok("POST", f"/home/sections/{id}", keep | {"content": s["content"] | (content or {})} | more)

    def test_home_starts_as_the_app_had_it(self):
        greeting, shown = self.home()
        self.assertIsNone(greeting)
        self.assertEqual([i for i in shown if not i.startswith("row-")], [h[0] for h in HOME if h[0] != "greeting"])
        self.assertEqual(shown["repairs"]["services"], ["tap-leak", "switch-socket", "drill-hang", "fan-install", "drain-block"])
        self.assertEqual(shown["ac-repairs"]["services"], ["ac-service", "washing-machine", "fridge"])
        self.assertEqual((shown["popular"]["kind"], shown["salon"]["more"]), ("services", "/category/salon"))
        self.assertEqual(len(shown["spotlight"]["cards"]), 5)
        for s in self.ok("GET", "/home"):  # the form accepts every part as it is
            self.ok("POST", f"/home/sections/{s['id']}", {k: s[k] for k in ("title", "note", "content")})

    def test_hidden_services_and_ended_offers_leave_the_home_page(self):
        self.undo += [("/catalog/services/massage/show", {}), ("/catalog/categories/pest/show", {}), ("/offers/FIXORA20/resume", {})]
        self.ok("POST", "/catalog/services/massage/hide", {})
        self.ok("POST", "/catalog/categories/pest/hide", {})
        self.ok("POST", "/offers/FIXORA20/pause", {})
        _, shown = self.home()
        self.assertEqual([c["title"] for c in shown["spotlight"]["cards"]], ["Ready for every wedding", "No visit fee, 10% off", "₹150 for you and a friend"])
        self.assertNotIn("Pest-free home", [c["label"] for c in shown["top"]["cards"]])
        self.assertNotIn("massage", shown["salon"]["services"])
        self.assertNotIn("mosquito", shown["new"]["services"])

    def test_change_sections(self):
        path = self.admin("POST", "/photos", content=JPEG).json()["path"]
        slides = self.section("spotlight")["content"]["slides"]
        self.change("spotlight", {"slides": [slides[1] | {"title": "Feel good", "photo": path, "endsOn": day(0)}, slides[2] | {"endsOn": day(-1)}, slides[3] | {"startsOn": day(1)}]}, title="This week")
        shown = self.home()[1]["spotlight"]
        self.assertEqual((shown["title"], [c["title"] for c in shown["cards"]], shown["cards"][0]["photo"]), ("This week", ["Feel good"], path))
        self.assertIn("now called “This week”", self.log()[0])
        self.change("repairs", {"category": None, "ids": ["fridge", "sofa"]})
        self.assertEqual(self.home()[1]["repairs"]["services"], ["fridge", "sofa"])

    def test_greeting(self):
        own = {"line1": "Happy", "line2": "Holi", "note": "Colour without the mess", "scene": "lamps", "startsOn": None, "endsOn": day(0)}
        self.bad("/home/sections/greeting", {"content": {"own": own}})  # the note is too long
        self.change("greeting", {"own": own | {"note": "Colours, no mess"}})
        self.assertEqual((self.home()[0]["line1"], self.home()[0]["note"]), ("HAPPY", "COLOURS, NO MESS"))
        self.change("greeting", {"own": own | {"note": "x", "endsOn": day(-1)}})
        self.assertIsNone(self.home()[0])
        self.bad("/home/sections/greeting/hide", {})

    def test_hide_and_order(self):
        before = [s["id"] for s in self.ok("GET", "/home")]
        movable = [i for i in before if i not in ("greeting", "top")]
        self.undo += [("/home/order", {"ids": movable}), ("/home/sections/salon/show", {})]
        self.ok("POST", "/home/sections/salon/hide", {})
        self.assertNotIn("salon", self.home()[1])
        self.ok("POST", "/home/order", {"ids": movable[::-1]})
        self.assertEqual([s["id"] for s in self.ok("GET", "/home")], ["greeting", "top", *movable[::-1]])
        self.bad("/home/order", {"ids": movable[1:]})
        self.bad("/home/order", {"ids": [*movable, "top"]})
        self.bad("/home/sections/categories/hide", {})

    def test_add_a_row(self):
        id = self.ok("POST", "/home/sections", {"title": "Wedding season", "content": {"look": "tiles", "ids": ["party-makeup", "facial"]}})["id"]
        self.undo.append((f"/home/sections/{id}/hide", {}))
        self.assertEqual((self.home()[1][id]["services"], self.home()[1][id]["look"]), (["party-makeup", "facial"], "tiles"))

    def test_bad_sections(self):
        slide = self.section("spotlight")["content"]["slides"][4]
        for change in ({"photo": "nothing"}, {"photo": None}, {"photo": "/photos/" + "0" * 32 + ".jpg"}, {"link": "https://example.com"}, {"color": "red"},
                       {"cta": ""}, {"coupon": "NOPE"}):
            self.bad("/home/sections/spotlight", {"title": "Hello", "content": {"slides": [slide | change]}})
        self.bad("/home/sections/spotlight", {"title": "Hello", "content": {"slides": [slide | {"link": "/service/moon"}]}}, 404)
        self.bad("/home/sections/spotlight", {"title": "", "content": {"slides": [slide]}})
        self.bad("/home/sections/spotlight", {"title": "Hello", "content": {"slides": []}})
        self.bad("/home/sections", {"title": "Empty", "content": {"look": "shelf"}})
        self.bad("/home/sections", {"title": "Twice", "content": {"look": "shelf", "ids": ["sofa", "sofa"]}})
        self.bad("/home/sections/moon", {"content": {}}, 404)
