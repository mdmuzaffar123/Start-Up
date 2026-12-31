# Fixora

An India-first home-services marketplace: book cleaning, plumbing, AC repair, salon and more.

| Folder | What it is | Docs |
| --- | --- | --- |
| [`fixora-app/`](fixora-app/) | Customer + partner mobile app (Expo, React Native, TypeScript) | [App README](fixora-app/README.md) |
| [`fixora-backend/`](fixora-backend/) | API: login, catalog, bookings, addresses and the partner app (Python, FastAPI, SQLAlchemy) | [Backend README](fixora-backend/README.md) |

## Run both locally

You need **Python 3.11+**, **Node.js** and **Expo Go** on your phone. First get the code:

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

No SMS provider is connected yet. In development the OTP screen shows the code for you.

## Before deploying the backend

Set these in the server's environment. The defaults are public and only safe for local use.

- `ENV=prod`: otherwise the API returns every OTP in its response, so anyone could log in as any number.
- `JWT_SECRET`: a long random value. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
- `DATABASE_URL`: a PostgreSQL database.
- `CORS_ORIGINS`: your own web origins instead of `*`.
