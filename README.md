# Fixora — Home Services App

React Native (Expo + expo-router + TypeScript) frontend for Fixora, a home-services
marketplace. Two apps in one codebase: the **customer app** and the **Fixora Partner app**.

## Run it

```bash
cd fixora-app
npm install          # already done once
npm start            # opens Expo Dev Tools
```

Then:
- **Phone:** install **Expo Go** (Play Store / App Store) and scan the QR code.
- **Android emulator:** press `a`  ·  **iOS simulator (macOS):** press `i`  ·  **Browser:** press `w`.

## Where things live

```
app/                       expo-router routes (file = screen)
  index.tsx                Onboarding
  login.tsx                Phone + OTP (working keypad)
  location.tsx             Set location
  (tabs)/                  Bottom-tab customer app
    index.tsx              Home
    bookings.tsx           My bookings
    plus.tsx               Fixora Plus
    account.tsx            Account
  category/[slug].tsx      Service list for a category
  service/[id].tsx         Service detail + package picker
  checkout.tsx             Cart -> slot -> payment (one stateful flow)
  confirmed.tsx            Booking confirmed
  track.tsx                Track partner
  rate.tsx                 Rate & tip
  search.tsx               Search
  wallet.tsx               Wallet & referrals
  support.tsx              Help, SOS, warranty
  notifications.tsx        Notifications + prefs
  partner/                 Fixora Partner app (separate stack)
    index.tsx              Dashboard + online toggle
    job.tsx                Job request (18s timer)
    active.tsx             Active job + OTP + checklist
    earnings.tsx           Earnings & payout

src/
  theme/tokens.ts          Colour, type, spacing, radius — single source of truth
  components/              Icon, ui primitives (Text, Card, Button…), Screen scaffold
  data/catalog.ts          Categories, services, packages (swap for an API later)
  store/cart.ts            Cart state + computeBill() pricing
  lib/money.ts             ₹ formatting, GST & visit-fee constants
```

## Notes
- Fonts: Space Grotesk (headings, prices) + Inter (body), loaded in `app/_layout.tsx`.
- All data is local mock data. Replace `src/data` and `src/store` reads with API calls
  when the backend is ready — the screens already consume typed helpers, not literals.
- Pricing lives only in `computeBill()`; change GST or the Plus visit-fee waiver there.

## Not built yet (intentional)
Partner KYC/onboarding, admin console, reschedule/cancel fee flow, multi-city pin-code
config, warranty claim journey, in-app chat. See the Fixora UI canvas for their designs.
