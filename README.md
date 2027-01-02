# Fixora

An India-first home-services marketplace: book cleaning, plumbing, AC repair, salon and more.

| Folder | What it is | Docs |
| --- | --- | --- |
| [`fixora-app/`](fixora-app/) | Customer + partner mobile app (Expo, React Native, TypeScript) | [App README](fixora-app/README.md) |
| [`fixora-backend/`](fixora-backend/) | API: login, catalog, bookings, payments, wallet, tracking, the assistant, the partner app and sample data (Python, FastAPI, SQLAlchemy) | [Backend README](fixora-backend/README.md) |
| [`fixora-admin/`](fixora-admin/) | Admin website: income, reports, bookings, customers, workers, services, prices, offers, support, staff and fees (React, TypeScript) | [Admin README](fixora-admin/README.md) |

## Run both locally

You need **Python 3.12+**, **Node.js** and **Expo Go** on your phone. First get the code:

```bash
git clone https://github.com/mdmuzaffar123/Start-Up.git
cd Start-Up
```

Then use one terminal for each part, both starting in the `Start-Up` folder.

**1. Backend**

```bash
cd fixora-backend
python -m venv .venv
source .venv/Scripts/activate      # PowerShell: .venv\Scripts\Activate.ps1 · macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**2. App**

```bash
cd fixora-app
npm install
npm start
```

Scan the QR code with Expo Go. Keep the phone and computer on the same Wi-Fi: the app
finds the backend on port 8000 of the computer running Expo. To use a different server,
set `EXPO_PUBLIC_API_URL` before `npm start`.

**3. Admin website** (optional)

```bash
cd fixora-admin
npm install
npm run demo
```

This opens it with a year of made-up data. To see your own data, follow the
[Admin README](fixora-admin/README.md).

Everything works with no accounts or keys: the OTP screen shows the code for you, and online
payments use a pretend page. To connect WhatsApp, SMS, email, Google and Razorpay's test mode, see
[Free accounts](fixora-backend/README.md#free-accounts).

## Put it online

| Part | Where | Settings |
| --- | --- | --- |
| Database | [Neon](https://neon.com), free plan | |
| Backend | [Render](https://render.com), free plan | [`render.yaml`](render.yaml) |
| Admin website | [Vercel](https://vercel.com) | [`fixora-admin/vercel.json`](fixora-admin/vercel.json) |
| Android app | An APK from [Expo's build service](https://docs.expo.dev/build/setup/) | [`fixora-app/eas.json`](fixora-app/eas.json) |
| iPhone | The app as a website, on Vercel | [`fixora-app/vercel.json`](fixora-app/vercel.json) |

Do it in this order, with the code on `main`:

1. **Neon:** make a project in Singapore and copy its connection string.
2. **Brevo:** make a free account at [brevo.com](https://www.brevo.com), confirm a sender address and create an API key. It sends
   the login codes. Under **Security → Authorised IPs**, don't block unknown addresses: Render's address changes.
3. **Render:** choose **New → Blueprint** and pick this repository. It asks for:
   - `DATABASE_URL`: the string from Neon
   - `ADMIN_EMAILS`: your email, to log in to the admin website
   - `BREVO_API_KEY` and `EMAIL_FROM`: from Brevo
   - `DEMO_PHONES` and `DEMO_CODE`: numbers for showing the app, like `+916000000001,+916000000002`, and a 6-digit code you choose

   Then `https://fixora-home-api.onrender.com/health` should say `"status":"ok"`.
4. **Vercel:** import this repository twice, with **Root Directory** `fixora-admin` and then `fixora-app`.
5. **APK:** in `fixora-app`, run `npx eas-cli@latest login`, then `npx eas-cli@latest build -p android --profile apk`.
   Open the link it gives on an Android phone.

Every push to `main` updates the backend and both websites. The APK has to be built again.

The apps find the backend through `.env.production` in `fixora-app` and `fixora-admin`. If the backend's address
changes, change both files. They are public, so never put a key in them.

**Before real customers:** the free server sleeps after 15 quiet minutes and takes about a minute to wake. Vercel's free
plan is only for non-commercial use. Customers need SMS or WhatsApp codes to confirm a phone number before booking
([Free accounts](fixora-backend/README.md#free-accounts)). An iPhone app needs Apple's paid developer account.
