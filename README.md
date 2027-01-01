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

## Put the backend online

[`render.yaml`](render.yaml) sets up the API and a PostgreSQL database on Render. Follow
[these steps](fixora-backend/README.md#put-it-online-with-render).

With `ENV=prod` the server won't start unless it has a private `JWT_SECRET` and a PostgreSQL
`DATABASE_URL`; `render.yaml` provides both.
