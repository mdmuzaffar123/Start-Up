import { create } from 'zustand';

export type Profile = {
  name: string;
  phone: string;
  email: string;
  address: string;
  photoUri: string | null;
};

type ProfileState = Profile & {
  update: (patch: Partial<Profile>) => void;
  initials: () => string;
};

export const useProfile = create<ProfileState>((set, get) => ({
  name: 'Aarav Raina',
  phone: '+91 98765 43210',
  email: 'aarav.r@email.com',
  address: 'B-404, Skyline Residency, Sector 62, Noida 201309',
  photoUri: null,
  update: (patch) => set(patch),
  initials: () => {
    const parts = get().name.trim().split(/\s+/);
    const a = parts[0]?.[0] ?? '';
    const b = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (a + b).toUpperCase() || 'U';
  },
}));
