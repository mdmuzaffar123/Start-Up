"""A professional's own details, helpers, training, and settling money with Fixora."""
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

from tests.base import ApiTest
from tests.test_partner import WORKER

from app.core.config import settings

BANK = {"accountName": "Rohit Kumar", "accountNumber": "123456789012", "ifsc": "hdfc0001234", "upi": "", "pan": "abcde1234f", "gstin": ""}


class PartnerProfileTest(ApiTest):
    def setUp(self):
        super().setUp()
        self.pro = self.login()
        self.p("POST", "/register", **WORKER)
        self.p("POST", "/dev-approve")

    def p(self, method, path, auth=None, **body):
        return self.client.request(method, f"/partner{path}", json=body or None, headers=auth or self.pro)

    def owed(self):
        return self.p("GET", "/earnings").json()["owedToFixora"]

    def do_job(self, collected=True):
        code = self.book().json()["code"]
        self.p("POST", f"/jobs/{code}/accept")
        self.p("POST", f"/jobs/{code}/set-off")
        otp = next(b for b in self.listed() if b["code"] == code)["startOtp"]
        self.p("POST", f"/jobs/{code}/start", startCode=otp)
        r = self.p("POST", f"/jobs/{code}/complete", paymentCollected=collected)
        self.assertEqual(r.status_code, 200, r.text)
        return code

    def admin(self, method, path="", **body):
        boss = self.login()
        phone = self.client.get("/auth/me", headers=boss).json()["phone"]
        with mock.patch.object(settings, "ADMIN_PHONES", phone):
            return self.client.request(method, f"/admin/api{path}", json=body or None, headers=boss)

    def my_id(self):
        return self.client.get("/auth/me", headers=self.pro).json()["id"]

    # --- Details

    def test_change_details(self):
        me = self.p("GET", "/me").json()
        self.assertEqual((me["travelKm"], me["trainingDone"], me["bank"], me["helpers"]), (25, [], None, []))
        me = self.p("PATCH", "/me", pincode="110001", travelKm=10, experienceYears=9).json()
        self.assertEqual((me["pincode"], me["travelKm"], me["experienceYears"]), ("110001", 10, 9))
        for bad in ({"pincode": "12"}, {"travelKm": 500}, {"experienceYears": -1}):
            self.assertEqual(self.p("PATCH", "/me", **bad).status_code, 422, bad)
        sneaky = self.p("PATCH", "/me", name="Someone Else", trades=["salon"], status="approved", travelKm=5).json()
        self.assertEqual((sneaky["name"], sneaky["trades"], sneaky["travelKm"]), ("Rohit Kumar", ["ac"], 5))
        self.assertEqual(self.p("PATCH", "/me", self.login(), travelKm=5).status_code, 404)

    def test_travel_distance_limits_jobs(self):
        self.client.post("/addresses", json={"label": "Home", "line": "Flat 12", "area": "Noida", "pincode": "201309", "lat": 28.62, "lng": 77.37}, headers=self.auth)
        address = self.client.get("/addresses", headers=self.auth).json()[0]["id"]
        code = self.book(addressId=address).json()["code"]
        self.p("POST", "/location", lat=28.71, lng=77.37)  # about 10 km away
        seen = lambda: code in [j["code"] for j in self.p("GET", "/jobs").json()["open"]]
        self.assertTrue(seen())
        self.p("PATCH", "/me", travelKm=5)
        self.assertFalse(seen())
        self.assertEqual(self.p("POST", f"/jobs/{code}/accept").status_code, 409)

    def test_bank_details(self):
        r = self.p("POST", "/bank", **BANK)
        self.assertEqual(r.json()["bank"], {"accountName": "Rohit Kumar", "accountLast4": "9012", "ifsc": "HDFC0001234", "upi": "", "panLast4": "234F", "gstin": ""})
        self.assertNotIn("123456789012", self.p("GET", "/me").text)
        self.assertNotIn("Your bank details were changed", self.notes(self.pro))
        self.assertEqual(self.p("POST", "/bank", upi="Rohit.K@okhdfc").json()["bank"]["upi"], "rohit.k@okhdfc")
        self.assertIn("Your bank details were changed", self.notes(self.pro))
        self.assertEqual(self.p("POST", "/bank", **BANK | {"accountNumber": None}).status_code, 400)  # none saved to keep
        self.p("POST", "/bank", **BANK)
        kept = self.p("POST", "/bank", **BANK | {"accountNumber": None, "pan": None, "upi": "new@upi"}).json()["bank"]
        self.assertEqual((kept["accountLast4"], kept["panLast4"], kept["upi"]), ("9012", "234F", "new@upi"))
        for bad in ({"upi": "nope"}, {"upi": ""}, BANK | {"ifsc": "HDFC1"}, BANK | {"ifsc": ""}, BANK | {"accountName": " "},
                    BANK | {"accountNumber": "12"}, BANK | {"pan": "12345"}, BANK | {"gstin": "x"}):
            self.assertEqual(self.p("POST", "/bank", **bad).status_code, 422, bad)
        self.assertEqual(self.p("POST", "/bank", **BANK | {"gstin": "09ABCDE1234F1Z5"}).status_code, 200)

    def test_training(self):
        self.p("POST", "/training", lesson="safety")
        self.p("POST", "/training", lesson="app")
        self.assertEqual(self.p("POST", "/training", lesson="app").json()["trainingDone"], ["app", "safety"])
        self.assertEqual(self.p("POST", "/training", lesson="magic").status_code, 422)

    def test_helpers(self):
        self.assertEqual(self.p("POST", "/helpers", name="Suresh", phone="+919876500001", agreed=False).status_code, 422)
        h = self.p("POST", "/helpers", name="Suresh", phone="+919876500001", agreed=True).json()["helpers"][0]
        self.assertEqual((h["name"], h["status"]), ("Suresh", "pending"))
        self.assertEqual(self.p("POST", "/helpers", name="Suresh", phone="+919876500001", agreed=True).status_code, 409)

        self.assertIn(h["id"], [x["id"] for x in self.admin("GET").json()["helpers"]])
        self.assertEqual(self.admin("POST", f"/helpers/{h['id']}/approve").status_code, 204)
        self.assertEqual(self.p("GET", "/me").json()["helpers"][0]["status"], "approved")
        self.assertIn("Suresh: approved", self.notes(self.pro))

        other = self.login()
        self.p("POST", "/register", other, **WORKER)
        self.assertEqual(self.p("DELETE", f"/helpers/{h['id']}", other).status_code, 404)
        self.assertEqual(self.p("DELETE", f"/helpers/{h['id']}").json()["helpers"], [])
        for n in range(6):
            r = self.p("POST", "/helpers", name="Helper", phone=f"+91987650001{n}", agreed=True)
        self.assertEqual(r.status_code, 400)

    # --- Money

    def test_worker_pays_what_they_owe(self):
        self.assertEqual(self.client.post("/payments", json={"purpose": "settle"}, headers=self.pro).status_code, 409)
        self.do_job()
        owed = self.owed()
        self.assertEqual(owed, 765 - 491)
        self.assertEqual(self.client.post("/payments", json={"purpose": "settle", "method": "wallet"}, headers=self.pro).status_code, 400)
        p = self.pay_demo(self.pro, purpose="settle", amount=10)  # the amount isn't theirs to choose
        self.assertEqual((p["status"], p["amount"]), ("paid", owed))
        self.assertEqual(self.owed(), 0)
        self.assertEqual([s["amount"] for s in self.p("GET", "/earnings").json()["settlements"]], [owed])
        self.assertEqual(self.client.post("/payments", json={"purpose": "settle"}, headers=self.auth).status_code, 409)

    def test_fixora_pays_the_worker(self):
        code = self.book().json()["code"]
        self.pay_demo(purpose="booking", bookingCode=code)
        self.p("POST", f"/jobs/{code}/accept")
        self.p("POST", f"/jobs/{code}/set-off")
        self.p("POST", f"/jobs/{code}/start", startCode=next(b for b in self.listed() if b["code"] == code)["startOtp"])
        self.p("POST", f"/jobs/{code}/complete", paymentCollected=False)
        self.assertEqual(self.owed(), -491)
        self.p("POST", "/bank", **BANK)
        me = self.my_id()
        row = next(x for x in self.admin("GET").json()["partners"] if x["userId"] == me)
        self.assertEqual(row["owed"], -491)
        self.assertIn("123456789012", row["payTo"])

        pay = f"/partners/{me}/paid"
        self.assertEqual(self.client.post(f"/admin/api{pay}", json={"amount": 1, "reference": "UTR1"}, headers=self.pro).status_code, 403)
        self.assertEqual(self.admin("POST", pay, amount=492, reference="UTR1").status_code, 400)
        self.assertEqual(self.admin("POST", pay, amount=200, reference="UTR1").status_code, 204)
        self.assertEqual(self.admin("POST", pay, amount=200, reference="UTR1").status_code, 409)
        self.assertEqual(self.owed(), -291)
        self.assertEqual(self.admin("POST", pay, amount=291, reference="UTR2").status_code, 204)
        self.assertIn("₹291 sent to you", self.notes(self.pro))
        row = next(x for x in self.admin("GET").json()["partners"] if x["userId"] == me)
        self.assertEqual((row["owed"], row["payTo"]), (0, ""))  # bank details only while needed

    def test_settling_counts_once(self):
        self.do_job()
        p = self.client.post("/payments", json={"purpose": "settle"}, headers=self.pro).json()
        self.client.post(p["url"].replace("http://testserver", ""))
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda _: self.client.post(f"/payments/{p['ref']}/check", headers=self.pro), range(4)))
        self.assertEqual(self.owed(), 0)

    def test_data_copy_includes_work(self):
        self.p("POST", "/bank", **BANK)
        data = self.client.get("/account/data", headers=self.pro).json()
        self.assertEqual(data["work_with_fixora"]["bank"][0]["account_number"], "123456789012")
        self.assertNotIn("work_with_fixora", self.client.get("/account/data", headers=self.auth).json())


if __name__ == "__main__":
    unittest.main()
