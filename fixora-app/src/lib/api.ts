import Constants from 'expo-constants';
import type { Category, Service, Package } from '@/data/catalog';

/**
 * Where the FastAPI backend lives.
 * - Set EXPO_PUBLIC_API_URL to override (e.g. your deployed Render URL).
 * - Otherwise we reuse the Expo dev-server host (your laptop's LAN IP) so a
 *   real phone on the same Wi-Fi can reach the backend on port 8000.
 * - Falls back to localhost (works in the web preview / emulator).
 */
function resolveBaseUrl(): string {
  const override = process.env.EXPO_PUBLIC_API_URL;
  if (override) return override.replace(/\/+$/, '');

  const hostUri =
    (Constants.expoConfig as any)?.hostUri ||
    (Constants as any).expoGoConfig?.hostUri ||
    (Constants as any).manifest?.debuggerHost ||
    '';
  const host = String(hostUri).split(':')[0];
  if (host) return `http://${host}:8000`;
  return 'http://localhost:8000';
}

export const API_URL = resolveBaseUrl();

export type Catalog = {
  categories: Category[];
  services: Service[];
  packages: Record<string, Package[]>;
};

/** Fetch categories + services from the backend and reshape to the app's types. */
export async function fetchCatalog(): Promise<Catalog> {
  const [catsRes, svcsRes] = await Promise.all([
    fetch(`${API_URL}/catalog/categories`),
    fetch(`${API_URL}/catalog/services`),
  ]);
  if (!catsRes.ok || !svcsRes.ok) {
    throw new Error(`Catalog request failed (${catsRes.status}/${svcsRes.status})`);
  }

  const catsJson = await catsRes.json();
  const svcsJson = await svcsRes.json();

  const categories: Category[] = catsJson.map((c: any) => ({
    slug: c.slug,
    label: c.label,
    icon: c.icon,
    tint: c.tint,
    image: c.image ?? undefined,
  }));

  const packages: Record<string, Package[]> = {};
  const services: Service[] = svcsJson.map((s: any) => {
    if (Array.isArray(s.packages) && s.packages.length) packages[s.id] = s.packages;
    const { packages: _drop, ...service } = s;
    return service as Service;
  });

  return { categories, services, packages };
}
