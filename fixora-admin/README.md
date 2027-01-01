# Fixora Admin

The website for running Fixora: income, reports, bookings, customers, workers, support, staff logins, fees, and what the app shows: services, prices, photos, offers and its home page.
It uses the same backend and database as the app.

First set up the backend ([Backend README](../fixora-backend/README.md)), then run `npm install` here once.

## Look around with sample data

```bash
npm run demo
```

This makes a separate database with a year of made-up customers and bookings, and opens the website.
Press **Send code**, then **Log in**. Nothing you do there touches your own data, and it starts fresh each time.

To see what staff see, log out and log in with `6000000002` (answers customers) or `6000000003` (does the accounts).

## Use your own data

1. In `fixora-backend/.env`, add your number: `ADMIN_PHONES=+919876543210`. Separate several with commas.
2. Start the backend, or restart it if it was running:
   `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`
3. Here, run `npm run dev` and log in with that number.

Numbers in `ADMIN_PHONES` are **owners**: they can open everything. Owners add other people on the **Staff** page.

## What the numbers mean

| Number | Meaning |
| --- | --- |
| Customers paid | The full bill of finished jobs, with GST. A job counts on the day it was finished, in Indian time. |
| Workers get | Their share of those bills. Tips are extra and all theirs. |
| GST | Collected for the government. |
| **Fixora's income** | What is left. It doesn't include Plus memberships, or wallet cashback and referral rewards: those are shown beside it. |
| Opened the app | Phones that opened the app. Counting starts from the day this version is running. |

Changes compare with the same number of days just before. For today, that is yesterday up to the same time.

## Services, prices and photos

- Changes show in the app the next time someone opens it, or comes back to it after a minute. Bookings already made keep their price.
- Nothing is deleted. **Hide** takes a service or a whole category out of the app, and you can show it again at any time.
- Photos are made smaller in your browser and saved in the database. Use only photos you took or are allowed to use.
- Only use an old, crossed-out price that you really charged before.
- Stars come from customers who rated a finished booking. Nobody can type them in; a service without any says “New”.
- A new category has no workers at first: approve someone who chose it as a skill, or nobody can take its bookings.

## Offers

- An offer takes off a percentage or an amount. You can limit it to a first booking, one category, a smallest order, some days, or a number of uses.
- **Fixora pays for the discount**, not the worker. While you type, the form shows what a booking would bring and warns you when you would lose money.
- A **secret code** isn't shown in the cart: only people you tell can type it.
- Turning an offer off works at once, also for someone who already has it in their cart. Bookings already made keep their discount.
- A cancelled booking gives its use back.

## App home page

- The phone shows the page as customers see it now. Click a part of it, or its name in the list, to change it.
- The greeting follows the season by itself, or shows your own words between two dates.
- A spotlight card can belong to an offer: it shows only while the offer runs, and tapping it puts the offer in the cart.
- Cards for hidden services leave by themselves and come back when you show the service again.

## Reports

- Pick a report and its dates, by day, week or month. A week starts on Monday. A tax year is April to March.
- **Download for Excel** saves the figures as a CSV file, which Excel and Google Sheets open. **Print or save as PDF** prints the page.
- The GST report lists every finished job with its tax, for your accountant. It doesn't include Plus memberships.

## Staff

- Each person logs in with their own number, and opens only what you tick. The server checks this on every request.
- Without **Income and reports**, they don't see what Fixora or a worker earns.
- Only owners open Staff, Settings and Activity. Turning a person off works at once.

## Settings

- The visit fee, GST, Fixora's share, Plus, wallet rewards, and the business details on invoices.
- Changes count for new bookings. Those already made keep their price, GST and worker's pay.
- Before you save, the page shows what one booking would bring, and what the last 30 days would have.
- Leave the GST number empty until you are registered: only a registered business may collect GST. Ask your accountant.

## Put it online

[`render.yaml`](../render.yaml) includes this website. Render asks for two addresses:

- `VITE_API_URL` on **fixora-admin**: the address of the API, like `https://fixora-api.onrender.com`
- `CORS_ORIGINS` on **fixora-api**: the address of this website, like `https://fixora-admin.onrender.com`

Logging in on the live server needs WhatsApp or SMS to be connected
([Free accounts](../fixora-backend/README.md#free-accounts)): it never shows codes on the screen.

If you add or change `VITE_API_URL` later, deploy fixora-admin again: it is read when the site is built.

## For developers

- `npm run check` checks the types; `npm run build` makes the files for a server in `dist/`.
- `src/charts.tsx` draws the charts, `src/pages/` has one file per page, `src/types.ts` mirrors the backend's schemas.
- `src/access.ts` lists the areas a person may open, like `app/api/access.py` in the backend. `src/bill.ts` does the same sums as its `pricing.py`.
- `src/phone.tsx` draws the home page's preview. When you change that page in the app, change it here too.
- `src/appIcons.tsx` copies the app's icons and colours, and `public/photos/` the photos that come with the app: change them together.
- The backend side is `app/api/routes/crm.py`, `admin_catalog.py`, `photos.py`, `coupons.py` (offers), `home.py`, `reports.py`, `staff.py` and `rules.py` (settings), and `app/services/stats.py` and `reports.py`. Every change made here is written to `admin_log`.
