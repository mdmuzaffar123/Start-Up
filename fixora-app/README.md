# Fixora — Home Services App

A React Native (**Expo** + **expo-router** + **TypeScript**) app for **Fixora**, an India-first
home-services marketplace (like Urban Company). One codebase ships two experiences: the
**customer app** and the **Fixora Partner app**.

> Mobile-first. Runs on Android & iOS via **Expo Go**, and in the browser for quick previews.

---

## ✨ Features

**Customer**
- Animated splash screen, onboarding, phone number + **OTP** login
- Location (use current / enter manually), admin-managed offers & category images on Home
- Browse categories → service detail with package picker → **cart → slot → payment**
- **Payments:** after the visit, online on Razorpay's page (cashback), or from the wallet; refunds on cancel
- **Live tracking** of the professional on a real map, with distance and time
- **Assistant** that answers from your own bookings, and passes the rest to the support team
- **Rating, tips and downloadable PDF invoice** after a job
- **Fixora Wallet** (add money, spend, refunds), **Fixora Plus**, **Refer & Earn** (share to WhatsApp/SMS/etc.)
- **Saved services**, profile editing (photo/name/phone/email/address)
- **Multi-language** (English + 22 Indian languages) applied across the app
- Help & support, Terms of Service, Privacy Policy, rate-the-app

**Partner (service professional)**
- Worker registration/consent form with verification, dashboard with online toggle,
  job requests with distance, directions, active job + start-OTP + checklist, earnings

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
  _layout.tsx              Root stack, font loading, animated splash, floating booking bar
  index.tsx                Onboarding
  login.tsx                Phone number login
  otp.tsx                  OTP entry
  location.tsx             Set location
  (tabs)/                  Bottom-tab customer app
    index.tsx              Home
    bookings.tsx           My bookings
    assistant.tsx          Assistant (chat)
    account.tsx            Account (profile, language, saved, support, legal)
    plus.tsx               Fixora Plus (routable, not a tab)
  category/[slug].tsx      Service list for a category
  service/[id].tsx         Service detail + package picker + save (bookmark)
  checkout.tsx             Cart → slot → payment (one stateful flow)
  confirmed.tsx            Booking confirmed
  track.tsx                Live tracking + animated rider (resizable map)
  rate.tsx                 Rate, tip & download PDF invoice
  saved.tsx                Saved services
  pay.tsx                  Waits while the customer pays on Razorpay's page
  wallet.tsx               Wallet: balance, add money, transactions
  refer.tsx                Refer & Earn
  language.tsx             Language picker (English + 22 Indian languages)
  terms.tsx / privacy.tsx  Legal
  search.tsx / support.tsx / notifications.tsx / profile-edit.tsx
  partner/                 Fixora Partner app (separate stack)
    register.tsx index.tsx job.tsx active.tsx earnings.tsx

src/
  theme/tokens.ts          Colour, type, spacing, radius — single source of truth
  components/              Icon, ui primitives, Screen scaffold, SplashScreen, ActiveBookingBar, LiveMap
  data/catalog.ts, offers.ts   Categories, services, packages, offers (swap for an API later)
  store/                   zustand stores: cart, profile, booking, account, payment, messages, partner, …
  lib/location.ts          GPS position, and turning it into an address
  lib/money.ts             ₹ formatting, GST & visit-fee constants
  lib/invoice.ts           PDF invoice (expo-print + expo-sharing)
```

---

## 🧱 Tech stack

- **Expo SDK 58** · React Native · TypeScript · **expo-router** (file-based routing)
- **zustand** for state · **react-native-svg** for all icons/illustrations/animations
- `@expo-google-fonts` — **Space Grotesk** (headings/prices) + **Inter** (body)
- `expo-print` + `expo-sharing` (PDF invoice) · `expo-image-picker` (profile photo)
- `react-native-maps` + `expo-location` (tracking) · `expo-web-browser` (payment page)

---

## 📝 Notes

- **Login, profile, addresses, catalog, bookings and the partner app** use the [backend](../fixora-backend/README.md). If it can't be
  reached, the app uses bundled catalog data and an offline demo login (booking needs a real login).
- Wallet, payments, Plus, referrals, notifications and support also use the backend. The offers on Home are in
  `src/data/offers.ts`. The profile photo stays on the phone.
- **Pricing** is decided by the server (`app/services/pricing.py`). `computeBill()` in `src/store/cart.ts` shows
  the same total, so change both together.
- **Maps** work in Expo Go without a key. The browser shows a drawn map instead. An Android build for the Play Store
  needs a Google Maps key.
- A professional's position is shared only while their app is open on the dashboard or the job.
- i18n: core UI is translated; add keys/languages in `src/store/i18n.ts` (missing keys
  fall back to English).

---

*Built with Expo. Made in Noida. 🇮🇳*
