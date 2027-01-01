import Constants from 'expo-constants';
import type { Category, Service, Package } from '@/data/catalog';
import type { Home } from '@/data/home';
import type { Rules } from '@/data/rules';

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
  /** No longer offered: only for naming what is in older bookings and workers' skills. */
  hidden: { categories: Category[]; services: Service[] };
  home: Home;
  rules: Rules;
};

const photoUrl = (image?: string | null) => (image?.startsWith('/') ? API_URL + image : image ?? undefined);
const split = <T,>(rows: (T & { hidden?: boolean })[]) => [rows.filter((r) => !r.hidden), rows.filter((r) => r.hidden)];

/** Fetch the catalog, the home page and the fees from the backend and reshape to the app's types. */
export async function fetchCatalog(): Promise<Catalog> {
  const [catsRes, svcsRes, homeRes, rulesRes] = await Promise.all([
    fetch(`${API_URL}/catalog/categories?hidden=true`),
    fetch(`${API_URL}/catalog/services?hidden=true`),
    fetch(`${API_URL}/home`),
    fetch(`${API_URL}/rules`),
  ]);
  if (!catsRes.ok || !svcsRes.ok || !homeRes.ok || !rulesRes.ok) {
    throw new Error(`Catalog request failed (${catsRes.status}/${svcsRes.status}/${homeRes.status}/${rulesRes.status})`);
  }

  const catsJson = await catsRes.json();
  const svcsJson = await svcsRes.json();
  const home: Home = await homeRes.json();
  const rules: Rules = await rulesRes.json();
  for (const s of home.sections) {
    if ('cards' in s) for (const c of s.cards) c.photo = photoUrl(c.photo) ?? null;
  }

  const [categories, oldCategories] = split<Category>(catsJson.map((c: any) => ({ ...c, image: photoUrl(c.image) })));

  const packages: Record<string, Package[]> = {};
  const [services, oldServices] = split<Service>(svcsJson.map((s: any) => {
    if (Array.isArray(s.packages) && s.packages.length) packages[s.id] = s.packages;
    const { packages: _drop, ...service } = s;
    return { ...service, image: photoUrl(s.image) };
  }));

  return { categories, services, packages, hidden: { categories: oldCategories, services: oldServices }, home, rules };
}
