import type { IconName } from '@/components/Icon';

/**
 * Promotional offers shown on the Home screen.
 * In production these come from the Fixora admin panel (title, art, coupon,
 * validity, target city). Here they are mock rows with the same shape, so the
 * Home screen already renders "admin content" — swap this array for an API call.
 */
export type Offer = {
  id: string;
  title: string;
  subtitle: string;
  code: string;
  bg: string;
  fg: string;
  accent: string;
  icon: IconName;
  dark?: boolean;
};

export const offers: Offer[] = [
  { id: 'o1', title: '20% off your first booking', subtitle: 'New to Fixora · up to ₹400 off', code: 'FIXORA20', bg: '#E3F0EC', fg: '#06584C', accent: '#0B7A6B', icon: 'gift' },
  { id: 'o2', title: 'Flat ₹150 off AC service', subtitle: 'Summer ready · 2 units or more', code: 'COOL150', bg: '#EAEDF6', fg: '#2A356B', accent: '#3C4A8B', icon: 'ac' },
  { id: 'o3', title: 'Refer & earn ₹150', subtitle: 'For you and your neighbour', code: 'AARAV150', bg: '#FBEEE3', fg: '#8A4A18', accent: '#B7591F', icon: 'gift' },
  { id: 'o4', title: 'Plus members save 10%', subtitle: 'On every booking, all year', code: 'PLUS', bg: '#121614', fg: '#FFFFFF', accent: '#FF7A3D', icon: 'star', dark: true },
];

/** Trust points shown on Home — also admin-editable copy in production. */
export const trustPoints: { icon: IconName; label: string }[] = [
  { icon: 'shield', label: 'Verified &\npolice-checked pros' },
  { icon: 'check', label: 'Upfront\nfixed pricing' },
  { icon: 'star', label: '30-day service\nguarantee' },
];
