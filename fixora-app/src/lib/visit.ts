import { useAuth, isLoggedIn } from '@/store/auth';
import { request } from './client';
import { device } from './device';

const KEY = 'fixora.visitor';
let countedOn = '';

/** A random id for this phone. It only has to be different from other phones' ids, not secret. */
async function visitorId() {
  const saved = await device.get(KEY);
  if (saved) return saved;
  const id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  await device.set(KEY, id);
  return id;
}

/** Tells the server the app was opened today, for the admin website. Nobody waits for it, and it may fail quietly. */
export async function countVisit() {
  const today = new Date().toDateString();
  if (countedOn === today) return;
  countedOn = today;
  try {
    await request(isLoggedIn() ? useAuth.getState().token : null, 'POST', '/visits', { visitor: await visitorId() });
  } catch {
    countedOn = ''; // try again the next time the app comes to the front
  }
}
