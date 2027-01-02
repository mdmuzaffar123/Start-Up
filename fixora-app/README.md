# Fixora — Home Services App

A React Native (**Expo** + **expo-router** + **TypeScript**) app for **Fixora**, an India-first
home-services marketplace (like Urban Company). One codebase ships two experiences: the
**customer app** and the **Fixora Partner app**.

> Mobile-first. Runs on Android & iOS via **Expo Go**, and in the browser for quick previews.

---

## ✨ Features

**Customer**
- Animated splash screen, onboarding, login by phone or email code, Google or Apple (Apple is a test page only)
- Photo-first **Home**: seasonal banner, categories, spotlight, services you can add right there; the header folds and the tab bar slides away as you scroll
- 27 services in 8 categories → service detail with package picker → **cart → slot → payment**
- **Payments:** after the visit, online in a payment sheet (cashback), or from the wallet; refunds on cancel
- **Live tracking** of the partner on a real map, with distance and time
- **Assistant** that answers from your live bookings, moves or cancels them, and passes the rest to the support team
- **Rating, tips and downloadable PDF invoice** after a job
- **Fixora Wallet** (add money, spend, refunds), **Fixora Plus**, **Refer & Earn** (share to WhatsApp/SMS/etc.)
- **Gift cards** to send and redeem, your rating from partners, choices for offers, a copy of your data, deleting your account
- **Saved services**, profile editing (photo/name/phone/email/address)
- **Multi-language** (English + 22 Indian languages) applied across the app
- Help & support, Terms of Service, Privacy Policy, rate-the-app

**Partner (the person who does the work)**
- Three tabs, in English and Hindi: **Jobs** (one online switch, next job, new jobs), **Earnings** (this week, and
  settling up with Fixora) and **Profile**
- Registration with consent; a job in three steps (go, start with the customer's code, finish); rating the customer
- Profile: checklist, helpers, job history, work area, training, help, bank/UPI/PAN/GST details, welfare policy

---

## ✅ Prerequisites

- **Node.js 18+** and **npm** (developed on Node 20+/npm 10+)
- **Expo Go** app on your phone — [Android](https://play.google.com/store/apps/details?id=host.exp.exponent) · [iOS](https://apps.apple.com/app/expo-go/id982107779)
- Optional: Android Studio (emulator) or Xcode (iOS simulator, macOS only)

---

## 🚀 Setup & run

```bash
# 1. Clone
git clone https://github.com/mdmuzaffar123/Start-Up.git
cd Start-Up/fixora-app

# 2. Install dependencies
npm install

# 3. Start the dev server
npm start
```

Then open the app:

- **Phone (recommended):** open **Expo Go** and scan the QR code shown in the terminal.
- **Android emulator:** press `a`  ·  **iOS simulator (macOS):** press `i`  ·  **Browser:** press `w`.

> **Windows PowerShell note:** if `npm` is blocked by the script execution policy, either use
> `npm.cmd start`, or run once:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.

> Some features use device capabilities — **PDF invoice, profile photo picker, and app sharing**
> work on a real device in **Expo Go**, not in the browser.

### Scripts

| Command | Does |
| --- | --- |
| `npm start` | Start Expo dev server |
| `npm run android` | Start and open on Android |
| `npm run ios` | Start and open on iOS (macOS) |
| `npm run web` | Start in the browser |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |

---

## 📁 Project structure

```
app/                       expo-router routes (file = screen)
  _layout.tsx              Root stack, font loading, animated splash, opening animation, floating cart and booking bars
  index.tsx                Onboarding
  login.tsx                Log in by phone, email, Google or Apple
  otp.tsx                  OTP entry
  social.tsx               Way back from the Google or Apple page
  location.tsx             Set location
  (tabs)/                  Bottom-tab customer app
    index.tsx              Home
    bookings.tsx           My bookings
    assistant.tsx          Assistant (chat)
    account.tsx            Account: shortcuts and the way to every page below
    plus.tsx               Fixora Plus (routable, not a tab)
  category/[slug].tsx      Service list for a category
  service/[id].tsx         Service detail + package picker + save (bookmark)
  checkout.tsx             Cart → slot → payment (one stateful flow)
  confirmed.tsx            Booking confirmed
  track.tsx                Live tracking + animated rider (resizable map)
  rate.tsx                 Rate, tip & download PDF invoice
  saved.tsx                Saved services
  services.tsx             All services, by category
  gift-cards.tsx           Buy, send and redeem gift cards
  payment-methods.tsx      Ways to pay (cards are never saved)
  my-rating.tsx            Rating from partners
  settings.tsx             Offer choices, copy of my data, delete account
  about.tsx                Version, terms, privacy, rate the app
  pay.tsx                  Payment sheet, with Razorpay's page inside it
  wallet.tsx               Wallet: balance, add money, transactions
  refer.tsx                Refer & Earn
  language.tsx             Language picker (English + 22 Indian languages)
  terms.tsx / privacy.tsx  Legal
  search.tsx / support.tsx / notifications.tsx / profile-edit.tsx
  partner/                 Fixora Partner app (separate stack)
    (tabs)/                Jobs, Earnings, Profile
    register.tsx job.tsx active.tsx history.tsx
    details.tsx area.tsx bank.tsx team.tsx training.tsx welfare.tsx

src/
  theme/tokens.ts          Colour, type, spacing, radius — single source of truth
  components/              Icon, ui primitives, Screen scaffold, service cards, SplashScreen, FloatingBars, LiveMap; home/ has the parts of Home
  data/catalog.ts          Bundled copy of the server's services, for when it can't be reached
  data/home.ts             What Home promotes: seasonal banner, spotlight, picks
  data/partnerHindi.ts     Hindi for the partner app, keyed by the English text
  data/photos.ts           Photos from assets/photos (free ones from Pexels; credits in its README)
  store/                   zustand stores: cart, profile, booking, account, payment, messages, partner, …
  lib/location.ts          GPS position, and turning it into an address
  lib/money.ts             ₹ formatting, GST & visit-fee constants
  lib/invoice.ts           The invoice page
  lib/savePdf.ts           Saves or shares a page as a PDF (also for "Download my data")
```

---

## 🧱 Tech stack

- **Expo SDK 58** · React Native · TypeScript · **expo-router** (file-based routing)
- **zustand** for state · **react-native-svg** for all icons/illustrations/animations
- `@expo-google-fonts` — **Space Grotesk** (headings/prices) + **Inter** (body)
- `expo-print` + `expo-file-system` + `expo-sharing` (PDF invoice) · `expo-image-picker` (profile photo)
- `react-native-maps` + `expo-location` (tracking) · `react-native-webview` (payment sheet)

---

## 📝 Notes

- **Login, profile, addresses, catalog, bookings and the partner app** use the [backend](../fixora-backend/README.md). If it can't be
  reached, the app uses bundled catalog data and an offline demo login (booking needs a real login).
- Wallet, payments, Plus, referrals, notifications and support also use the backend. What Home shows and the offers in the cart
  are changed on the admin website; `src/data/home.ts` has the first version, for when there is no connection. A service shows the photo uploaded on the [admin website](../fixora-admin/README.md),
  else `assets/photos/<service id>.jpg`, else its icon.
  Ratings are the average of what customers gave finished bookings; a service nobody has rated yet says "New". The profile photo stays on the phone.
- **Pricing** is decided by the server (`app/services/pricing.py`). `computeBill()` in `src/store/cart.ts` shows
  the same total, so change both together. The fees, GST and the business details on invoices are set on the admin website;
  `src/data/rules.ts` has the first version, for when there is no connection.
- **Maps** work in Expo Go without a key. The browser and the installed Android app show a drawn map instead.
- **Real map in the Android app:** make a Google Maps key (Google asks for a billing account), add it to the
  [`react-native-maps` plugin](https://docs.expo.dev/versions/latest/sdk/map-view/) in `app.json`, and change `hasLiveMap` in `src/components/LiveMap.tsx`.
- **Installing it:** the [main README](../README.md#put-it-online) has the steps for the Android APK and the iPhone website.
- A partner's position is shared only while their app is open on the dashboard or the job.
- i18n: core UI is translated; add keys/languages in `src/store/i18n.ts` (missing keys
  fall back to English). The partner app writes its English in place with `p('…')`; add the Hindi to
  `src/data/partnerHindi.ts`. The chosen language is kept on the phone.

---

*Built with Expo. Made in Noida. 🇮🇳*
