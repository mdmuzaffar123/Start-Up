import { create } from 'zustand';

type SavedState = {
  ids: string[];
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
};

export const useSaved = create<SavedState>((set, get) => ({
  // Seeded with a couple of services so the Saved tab opens with content.
  ids: ['ac-service', 'sofa'],
  has: (id) => get().ids.includes(id),
  toggle: (id) =>
    set((s) => (s.ids.includes(id) ? { ids: s.ids.filter((x) => x !== id) } : { ids: [...s.ids, id] })),
  remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
}));
