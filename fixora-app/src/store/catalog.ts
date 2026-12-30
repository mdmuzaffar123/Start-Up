import { create } from 'zustand';
import {
  categories as seedCategories,
  services as seedServices,
  packagesFor as seedPackages,
} from '@/data/catalog';
import type { Category, Service, Package } from '@/data/catalog';
import { fetchCatalog } from '@/lib/api';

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
  source: 'local' | 'api';
  hydrate: () => Promise<void>;
  serviceById: (id: string) => Service | undefined;
  servicesByCategory: (slug: string) => Service[];
  packagesFor: (id: string) => Package[];
};

export const useCatalog = create<CatalogState>((set, get) => ({
  categories: seedCategories,
  services: seedServices,
  packages: seedPackages,
  source: 'local',

  hydrate: async () => {
    try {
      const data = await fetchCatalog();
      if (data.categories.length && data.services.length) {
        set({ categories: data.categories, services: data.services, packages: data.packages, source: 'api' });
      }
    } catch (e) {
      // Stay on the bundled data — the app keeps working if the API is down.
      console.warn('[catalog] API unavailable, using bundled data:', e);
    }
  },

  serviceById: (id) => get().services.find((s) => s.id === id),

  servicesByCategory: (slug) => {
    const inCat = get().services.filter((s) => s.categorySlug === slug);
    return inCat.length ? inCat : get().services.filter((s) => s.categorySlug === 'cleaning');
  },

  packagesFor: (id) => get().packages[id] ?? [],
}));
