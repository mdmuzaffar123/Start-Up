import { color as C } from '@/theme/tokens';
import type { IconName } from '@/components/Icon';

/** What the Home screen shows. It is changed on the admin website and arrives in this shape. */

export type Occasion = { lines: [string, string]; note: string; scene: 'fireworks' | 'lamps' | 'sun' | 'rain' };

/** The banner's theme for a date, unless the admin website has its own. Festivals that move each year get a whole season. */
export function occasionFor(d: Date): Occasion {
  const day = (d.getMonth() + 1) * 100 + d.getDate(); // 1231 = 31 December
  if (day >= 1220 || day <= 110) return { lines: ['NEW', 'YEAR'], note: 'REFRESH', scene: 'fireworks' };
  if (day >= 1001 && day <= 1115) return { lines: ['FESTIVE', 'GLOW'], note: 'GET HOME READY', scene: 'lamps' };
  if (day >= 401 && day <= 630) return { lines: ['SUMMER', 'COOL'], note: 'AC CHECK TIME', scene: 'sun' };
  if (day >= 701 && day <= 930) return { lines: ['MONSOON', 'READY'], note: 'NO LEAKS, NO DAMP', scene: 'rain' };
  return { lines: ['HOME', 'REFRESH'], note: 'MADE EASY', scene: 'fireworks' };
}

export type Card = { label: string; photo: string | null; link: string };
export type Slide = { eyebrow: string; title: string; note: string; cta: string; photo: string | null; color: string; link: string; coupon: string | null };
export type Upgrade = { title: string; note: string; detail: string; photo: string | null; service: string };

type Titled = { id: string; title: string; note: string };
/** `photo` is a name in `photos.ts` or a web address; null: the photo of what the card opens. */
export type Section = Titled &
  (
    | { kind: 'cards'; cards: Card[] }
    | { kind: 'slides'; cards: Slide[] }
    | { kind: 'big'; cards: Upgrade[] }
    | { kind: 'services'; look: 'shelf' | 'tiles'; services: string[]; more: string | null }
    | { kind: 'categories' | 'again' | 'ac' }
  );
export type Home = { greeting: (Omit<Occasion, 'lines'> & { line1: string; line2: string }) | null; sections: Section[] };

/** The backgrounds a spotlight card can have. */
export const slideColors: Record<string, { bg: string; dark?: boolean }> = {
  green: { bg: C.brandDark, dark: true },
  black: { bg: C.dark, dark: true },
  sky: { bg: '#DDEBEE' },
  pink: { bg: '#F7E3E6' },
  peach: { bg: C.accentSoft },
  sand: { bg: C.tint.carp.bg },
  lilac: { bg: C.tint.paint.bg },
};

const shelf = (id: string, title: string, note: string, services: string[], more: string | null): Section => ({ id, kind: 'services', look: 'shelf', title, note, services, more });
const plain = { title: '', note: '' };

/** Shown until the server answers. The same as what a new server starts with (`fixora-backend/app/db/seed_home.py`). */
export const firstHome: Home = {
  greeting: null,
  sections: [
    {
      id: 'top', kind: 'cards', ...plain,
      cards: [
        { label: 'Home deep clean', photo: 'team', link: '/service/deep-2bhk' },
        { label: 'Get party ready', photo: 'couple', link: '/service/party-makeup' },
        { label: 'Sofa shampoo', photo: null, link: '/service/sofa' },
        { label: 'Light it up', photo: 'string-lights', link: '/service/light-install' },
        { label: 'Pest-free home', photo: 'general-pest', link: '/category/pest' },
      ],
    },
    { id: 'categories', kind: 'categories', ...plain },
    {
      id: 'spotlight', kind: 'slides', title: 'In the spotlight', note: '',
      cards: [
        { eyebrow: 'New to Fixora', title: '20% off your first booking', note: 'Code FIXORA20 · up to ₹400', cta: 'Browse', photo: 'team', color: 'green', link: '/services', coupon: 'FIXORA20' },
        { eyebrow: 'Massage at home', title: 'One hour, just for you', note: '', cta: 'Book now', photo: null, color: 'sky', link: '/service/massage', coupon: null },
        { eyebrow: 'Party makeup', title: 'Ready for every wedding', note: '', cta: 'Book now', photo: null, color: 'pink', link: '/service/party-makeup', coupon: null },
        { eyebrow: 'Fixora Plus', title: 'No visit fee, 10% off', note: 'On every booking', cta: 'Join', photo: 'kitchen', color: 'black', link: '/(tabs)/plus', coupon: null },
        { eyebrow: 'Refer & earn', title: '₹150 for you and a friend', note: '', cta: 'Invite', photo: 'couple', color: 'peach', link: '/refer', coupon: null },
      ],
    },
    { id: 'new', kind: 'services', look: 'tiles', title: 'New and noteworthy', note: '', services: ['washing-machine', 'party-makeup', 'waterproofing', 'furniture-assembly', 'mosquito', 'light-install'], more: '/services' },
    shelf('popular', 'Popular services', 'A good place to start', ['deep-2bhk', 'bathroom', 'sofa', 'kitchen', 'ac-service', 'tap-leak'], null),
    { id: 'again', kind: 'again', title: 'Book again', note: "Services you've had before" },
    { id: 'ac-card', kind: 'ac', ...plain },
    shelf('salon', 'Salon at home', "Relax, we'll come to you", ['facial', 'blow-dry', 'manicure', 'party-makeup', 'mens-grooming', 'massage'], '/category/salon'),
    {
      id: 'upgrades', kind: 'big', title: 'Home upgrades', note: 'Bigger jobs, one fixed price',
      cards: [
        { title: 'Fresh walls', note: 'Washable paint, clean finish', detail: 'Done in a day', photo: 'tall-painting', service: 'room-painting' },
        { title: 'No more damp', note: 'Stop leaks at the source', detail: 'Per bathroom', photo: 'tall-bathroom', service: 'waterproofing' },
        { title: 'Wood that shines', note: 'Tables, doors, cupboards', detail: 'Two coats', photo: 'tall-wood', service: 'wood-polish' },
      ],
    },
    shelf('repairs', 'Quick home repairs', 'Taps, switches, drilling and more', ['tap-leak', 'switch-socket', 'drill-hang', 'fan-install', 'drain-block'], '/services'),
    shelf('ac-repairs', 'AC & appliance repair', '', ['ac-service', 'washing-machine', 'fridge'], '/category/ac'),
  ],
};

export const trustPoints: { icon: IconName; label: string }[] = [
  { icon: 'shield', label: 'Verified &\npolice-checked pros' },
  { icon: 'check', label: 'Upfront\nfixed pricing' },
  { icon: 'star', label: '30-day service\nguarantee' },
];
