import type { Point } from '@/lib/location';

/** The browser preview has no native map, so screens show the drawn one instead. */
export const hasLiveMap = false;

export function LiveMap(_: { home: Point; pro: Point | null; height: number }) {
  return null;
}
