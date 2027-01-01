import { createContext, useContext } from 'react';
import type { Me } from './types';

/** Who is logged in. The server checks every request; here it only decides what to show. */
export const MeContext = createContext<Me>({ name: '', phone: '', areas: [] });
export type Area = 'owner' | 'money' | 'bookings' | 'customers' | 'workers' | 'app' | 'support';

export function useCan() {
  const { areas } = useContext(MeContext);
  return (area: Area) => areas.includes(area);
}

/** What the owner can switch on for someone: fixora-backend/app/api/access.py. */
export const AREAS: [Exclude<Area, 'owner'>, string, string][] = [
  ['bookings', 'Bookings', 'Give to a worker, move and cancel. Shows customers’ phones and addresses.'],
  ['customers', 'Customers', 'Details, wallet and past bookings, and blocking someone.'],
  ['workers', 'Workers', 'Approve and block workers, and see their details.'],
  ['support', 'Support', 'Answer messages, check helpers and send refunds again.'],
  ['app', 'Services, offers and app home', 'Change prices, photos, discounts and what the app’s home page shows.'],
  ['money', 'Income and reports', 'What Fixora earns, every report, and saving what you paid workers.'],
];
