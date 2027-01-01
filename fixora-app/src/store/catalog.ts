import { create } from 'zustand';
import {
  categories as seedCategories,
  services as seedServices,
  packagesFor as seedPackages,
} from '@/data/catalog';
import type { Category, Service, Package } from '@/data/catalog';
import { firstHome, type Home } from '@/data/home';
import { firstRules, type Rules } from '@/data/rules';
import { fetchCatalog, type Catalog } from '@/lib/api';

/**
 * Live catalog, backed by the API.
 *
 * It starts seeded with the bundled data (so screens render instantly and the
 * app still works offline), then `hydrate()` replaces it with the server's data.
 * Helper selectors mirror the old functions in `src/data/catalog.ts`.
 */
type CatalogState = {
  categories: Category[];
  services: Service[];
  packages: Record<string, Package[]>;
  hidden: Catalog['hidden'];
  home: Home;
  rules: Rules;
  source: 'local' | 'api';
  /** Load the server's latest. `ifOlderThan` (ms) skips it when that was just done. */
  hydrate: (ifOlderThan?: number) => Promise<void>;
  /** Only what can be booked now. */
  serviceById: (id: string) => Service | undefined;
  /** Also services no longer offered, for jobs booked before. */
  anyServiceById: (id: string) => Service | undefined;
  packagesFor: (id: string) => Package[];
};

let loadedAt = 0;

export const useCatalog = create<CatalogState>((set, get) => ({
  categories: seedCategories,
  services: seedServices,
  packages: seedPackages,
  hidden: { categories: [], services: [] },
  home: firstHome,
  rules: firstRules,
  source: 'local',

  hydrate: async (ifOlderThan = 0) => {
    if (Date.now() - loadedAt < ifOlderThan) return;
    try {
      const data = await fetchCatalog();
      if (data.categories.length && data.services.length) {
        set({ ...data, source: 'api' });
        loadedAt = Date.now();
      }
    } catch (e) {
      // Stay on the bundled data — the app keeps working if the API is down.
      console.warn('[catalog] API unavailable, using bundled data:', e);
    }
  },

  serviceById: (id) => get().services.find((s) => s.id === id),
  anyServiceById: (id) => get().serviceById(id) ?? get().hidden.services.find((s) => s.id === id),

  packagesFor: (id) => get().packages[id] ?? [],
}));
