import type { ImageSourcePropType } from 'react-native';
import type { Category, Service } from './catalog';

/** Bundled photos, so they show without a connection. Credits: assets/photos/README.md. */
export const photos = {
  'ac-service': require('../../assets/photos/ac-service.jpg'),
  'bath-fitting': require('../../assets/photos/bath-fitting.jpg'),
  'bathroom': require('../../assets/photos/bathroom.jpg'),
  'blow-dry': require('../../assets/photos/blow-dry.jpg'),
  'carpenter': require('../../assets/photos/carpenter.jpg'),
  'cleaner': require('../../assets/photos/cleaner.jpg'),
  'couple': require('../../assets/photos/couple.jpg'),
  'deep-2bhk': require('../../assets/photos/deep-2bhk.jpg'),
  'drain-block': require('../../assets/photos/drain-block.jpg'),
  'drill-hang': require('../../assets/photos/drill-hang.jpg'),
  'facial': require('../../assets/photos/facial.jpg'),
  'fan-install': require('../../assets/photos/fan-install.jpg'),
  'fridge': require('../../assets/photos/fridge.jpg'),
  'furniture-assembly': require('../../assets/photos/furniture-assembly.jpg'),
  'general-pest': require('../../assets/photos/general-pest.jpg'),
  'kitchen': require('../../assets/photos/kitchen.jpg'),
  'light-install': require('../../assets/photos/light-install.jpg'),
  'manicure': require('../../assets/photos/manicure.jpg'),
  'massage': require('../../assets/photos/massage.jpg'),
  'mens-grooming': require('../../assets/photos/mens-grooming.jpg'),
  'mosquito': require('../../assets/photos/mosquito.jpg'),
  'party-makeup': require('../../assets/photos/party-makeup.jpg'),
  'plumber': require('../../assets/photos/plumber.jpg'),
  'room-painting': require('../../assets/photos/room-painting.jpg'),
  'sofa': require('../../assets/photos/sofa.jpg'),
  'string-lights': require('../../assets/photos/string-lights.jpg'),
  'switch-socket': require('../../assets/photos/switch-socket.jpg'),
  'tall-bathroom': require('../../assets/photos/tall-bathroom.jpg'),
  'tall-painting': require('../../assets/photos/tall-painting.jpg'),
  'tall-wood': require('../../assets/photos/tall-wood.jpg'),
  'tap-leak': require('../../assets/photos/tap-leak.jpg'),
  'team': require('../../assets/photos/team.jpg'),
  'wall-touchup': require('../../assets/photos/wall-touchup.jpg'),
  'washing-machine': require('../../assets/photos/washing-machine.jpg'),
  'waterproofing': require('../../assets/photos/waterproofing.jpg'),
  'wood-polish': require('../../assets/photos/wood-polish.jpg'),
} satisfies Record<string, number>;

export type PhotoName = keyof typeof photos;

const CATEGORY: Record<string, PhotoName> = {
  cleaning: 'cleaner',
  salon: 'facial',
  ac: 'ac-service',
  plumbing: 'plumber',
  electrician: 'switch-socket',
  painting: 'wall-touchup',
  carpenter: 'carpenter',
  pest: 'mosquito',
};

/** A photo by its name here, or by its web address. */
export const photoCalled = (name: string): ImageSourcePropType | undefined => (name.includes(':') ? { uri: name } : photos[name as PhotoName]);

/** The one uploaded on the admin website, or the app's own, which has the same name as the service's id. */
export const servicePhoto = (s: Service): ImageSourcePropType | undefined => (s.image ? { uri: s.image } : photos[s.id as PhotoName]);
export const categoryPhoto = (c: Category): ImageSourcePropType | undefined => (c.image ? { uri: c.image } : photos[CATEGORY[c.slug]]);
