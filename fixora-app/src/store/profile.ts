import { create } from 'zustand';

/** What the app shows about the user. Set from the account on login; see store/auth. */
export type Profile = {
  name: string;
  phone: string;
  email: string;
  /** Only on this phone, until the app restarts: photos aren't uploaded yet. */
  photoUri: string | null;
};

const EMPTY: Profile = { name: '', phone: '', email: '', photoUri: null };

type ProfileState = Profile & {
  update: (patch: Partial<Profile>) => void;
  reset: () => void;
  initials: () => string;
};

export const useProfile = create<ProfileState>((set, get) => ({
  ...EMPTY,
  update: (patch) => set(patch),
  reset: () => set(EMPTY),
  initials: () => initialsOf(get().name),
}));

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return ((parts[0]?.[0] ?? '') + last).toUpperCase() || 'U';
}
