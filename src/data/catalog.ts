import type { IconName } from '@/components/Icon';
import type { TintName } from '@/theme/tokens';

export type Category = {
  slug: string;
  label: string;
  icon: IconName;
  tint: TintName;
  /**
   * Category tile image, set by the admin panel (remote URL).
   * When empty the Home screen falls back to the themed icon tile.
   */
  image?: string;
};

export const categories: Category[] = [
  { slug: 'cleaning', label: 'Cleaning', icon: 'broom', tint: 'clean' },
  { slug: 'plumbing', label: 'Plumbing', icon: 'tap', tint: 'plumb' },
  { slug: 'electrician', label: 'Electrician', icon: 'bolt', tint: 'elec' },
  { slug: 'ac', label: 'AC & appliance', icon: 'ac', tint: 'ac' },
  { slug: 'carpenter', label: 'Carpenter', icon: 'hammer', tint: 'carp' },
  { slug: 'painting', label: 'Painting', icon: 'roller', tint: 'paint' },
  { slug: 'pest', label: 'Pest control', icon: 'bug', tint: 'pest' },
  { slug: 'salon', label: 'Salon at home', icon: 'scissors', tint: 'salon' },
];

export type Service = {
  id: string;
  categorySlug: string;
  name: string;
  meta: string;
  price: number;
  strike?: number;
  rating: number;
  reviews: string;
  icon: IconName;
  tint: TintName;
  durationLabel: string;
  popular?: boolean;
  included: string[];
};

export const services: Service[] = [
  {
    id: 'deep-2bhk',
    categorySlug: 'cleaning',
    name: 'Deep cleaning — 2 BHK',
    meta: '4–5 hrs · 2 professionals · machine wash',
    price: 2499,
    strike: 3200,
    rating: 4.84,
    reviews: '12.6k',
    icon: 'broom',
    tint: 'clean',
    durationLabel: '4–5 hrs',
    popular: true,
    included: [
      'Floor, skirting and corner scrubbing in every room',
      'Bathroom hard-water and tile descaling, 2 bathrooms',
      'Kitchen slab, cabinet fronts and sink degrease',
      'Balcony, window grills and reachable glass',
      'Fan, switchboard and light-fitting dusting',
    ],
  },
  {
    id: 'bathroom',
    categorySlug: 'cleaning',
    name: 'Bathroom deep clean',
    meta: '60–75 min · per bathroom · hard-water scrub',
    price: 499,
    rating: 4.78,
    reviews: '9.2k',
    icon: 'broom',
    tint: 'pest',
    durationLabel: '60–75 min',
    included: [
      'Floor, wall tile and grout descaling',
      'WC, washbasin and fittings sanitised',
      'Exhaust fan and mirror polish',
    ],
  },
  {
    id: 'sofa',
    categorySlug: 'cleaning',
    name: 'Sofa shampoo — 5 seater',
    meta: '90 min · foam + vacuum extraction',
    price: 1099,
    rating: 4.69,
    reviews: '3.8k',
    icon: 'sofa',
    tint: 'carp',
    durationLabel: '90 min',
    included: ['Foam shampoo of all seats and cushions', 'Vacuum extraction of dirt and mites', 'Fabric-safe deodorise'],
  },
  {
    id: 'kitchen',
    categorySlug: 'cleaning',
    name: 'Kitchen + chimney degrease',
    meta: '2–3 hrs · includes chimney filter wash',
    price: 1349,
    rating: 4.74,
    reviews: '6.1k',
    icon: 'ac',
    tint: 'ac',
    durationLabel: '2–3 hrs',
    included: ['Platform, tiles and cabinet degrease', 'Chimney filter and hood wash', 'Sink and drain descale'],
  },
  {
    id: 'ac-service',
    categorySlug: 'ac',
    name: 'AC service & gas refill',
    meta: '60–90 min · per unit · jet wash',
    price: 599,
    rating: 4.79,
    reviews: '8.1k',
    icon: 'ac',
    tint: 'ac',
    durationLabel: '60–90 min',
    popular: true,
    included: ['Filter and coil jet wash', 'Gas pressure check and top-up', 'Drainage and cooling test'],
  },
  {
    id: 'tap-leak',
    categorySlug: 'plumbing',
    name: 'Tap & pipe leak repair',
    meta: '30–60 min · parts billed at MRP',
    price: 249,
    rating: 4.71,
    reviews: '5.4k',
    icon: 'tap',
    tint: 'plumb',
    durationLabel: '30–60 min',
    popular: true,
    included: ['Leak diagnosis and sealing', 'Washer / cartridge replacement', 'Post-fix pressure test'],
  },
];

export const popular = services.filter((s) => s.popular);

export function serviceById(id: string): Service | undefined {
  return services.find((s) => s.id === id);
}

export function servicesByCategory(slug: string): Service[] {
  const inCat = services.filter((s) => s.categorySlug === slug);
  return inCat.length ? inCat : services.filter((s) => s.categorySlug === 'cleaning');
}

export type Package = { name: string; desc: string; price: number };

export const packagesFor: Record<string, Package[]> = {
  'deep-2bhk': [
    { name: 'Standard deep clean', desc: 'Dry + wet mopping, bathrooms, kitchen, balconies. 2 professionals.', price: 2499 },
    { name: 'Premium + sofa shampoo', desc: 'Everything in Standard plus 5-seater sofa shampoo and chimney degrease.', price: 3399 },
  ],
};
