import type { Href } from 'expo-router';
import { color as C } from '@/theme/tokens';
import type { IconName } from '@/components/Icon';
import type { PhotoName } from './photos';

/** What the Home screen promotes. Later this can come from an admin panel, in the same shape. */

export type Occasion = { lines: [string, string]; note: string; scene: 'fireworks' | 'lamps' | 'sun' | 'rain' };

/** The banner's theme for a date. Festivals that move each year get a whole season. */
export function occasionFor(d: Date): Occasion {
  const day = (d.getMonth() + 1) * 100 + d.getDate(); // 1231 = 31 December
  if (day >= 1220 || day <= 110) return { lines: ['NEW', 'YEAR'], note: 'REFRESH', scene: 'fireworks' };
  if (day >= 1001 && day <= 1115) return { lines: ['FESTIVE', 'GLOW'], note: 'GET HOME READY', scene: 'lamps' };
  if (day >= 401 && day <= 630) return { lines: ['SUMMER', 'COOL'], note: 'AC CHECK TIME', scene: 'sun' };
  if (day >= 701 && day <= 930) return { lines: ['MONSOON', 'READY'], note: 'NO LEAKS, NO DAMP', scene: 'rain' };
  return { lines: ['HOME', 'REFRESH'], note: 'MADE EASY', scene: 'fireworks' };
}

export type PhotoCard = { label: string; photo: PhotoName; href: Href };

export const heroCards: PhotoCard[] = [
  { label: 'Home deep clean', photo: 'team', href: '/service/deep-2bhk' },
  { label: 'Get party ready', photo: 'couple', href: '/service/party-makeup' },
  { label: 'Sofa shampoo', photo: 'sofa', href: '/service/sofa' },
  { label: 'Light it up', photo: 'string-lights', href: '/service/light-install' },
  { label: 'Pest-free home', photo: 'general-pest', href: '/category/pest' },
];

export type Slide = { eyebrow: string; title: string; note?: string; cta: string; photo: PhotoName; bg: string; dark?: boolean; href: Href };

export const spotlight: Slide[] = [
  { eyebrow: 'New to Fixora', title: '20% off your first booking', note: 'Code FIXORA20 · up to ₹400', cta: 'Browse', photo: 'team', bg: C.brandDark, dark: true, href: '/services' },
  { eyebrow: 'Massage at home', title: 'One hour, just for you', cta: 'Book now', photo: 'massage', bg: '#DDEBEE', href: '/service/massage' },
  { eyebrow: 'Party makeup', title: 'Ready for every wedding', cta: 'Book now', photo: 'party-makeup', bg: '#F7E3E6', href: '/service/party-makeup' },
  { eyebrow: 'Fixora Plus', title: 'No visit fee, 10% off', note: 'On every booking', cta: 'Join', photo: 'kitchen', bg: C.dark, dark: true, href: '/(tabs)/plus' },
  { eyebrow: 'Refer & earn', title: '₹150 for you and a friend', cta: 'Invite', photo: 'couple', bg: C.accentSoft, href: '/refer' },
];

/** Service ids. */
export const newServices = ['washing-machine', 'party-makeup', 'waterproofing', 'furniture-assembly', 'mosquito', 'light-install'];
export const popularServices = ['deep-2bhk', 'ac-service', 'tap-leak', 'bathroom', 'kitchen', 'sofa'];

export type Upgrade = { title: string; note: string; photo: PhotoName; name: string; detail: string; href: Href };

export const upgrades: Upgrade[] = [
  { title: 'Fresh walls', note: 'Washable paint, clean finish', photo: 'tall-painting', name: 'Room painting', detail: 'Done in a day', href: '/service/room-painting' },
  { title: 'No more damp', note: 'Stop leaks at the source', photo: 'tall-bathroom', name: 'Waterproofing', detail: 'Per bathroom', href: '/service/waterproofing' },
  { title: 'Wood that shines', note: 'Tables, doors, cupboards', photo: 'tall-wood', name: 'Furniture polish', detail: 'Two coats', href: '/service/wood-polish' },
];

export const trustPoints: { icon: IconName; label: string }[] = [
  { icon: 'shield', label: 'Verified &\npolice-checked pros' },
  { icon: 'check', label: 'Upfront\nfixed pricing' },
  { icon: 'star', label: '30-day service\nguarantee' },
];
