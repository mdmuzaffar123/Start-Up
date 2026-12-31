import * as Location from 'expo-location';

export type Point = { lat: number; lng: number };

/** Where this phone is. Asks for permission the first time. Throws an Error fit to show. */
export async function currentPoint(): Promise<Point> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('Allow location for this app in your phone settings, or type your address instead.');
  try {
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    throw new Error("Your phone couldn't find its location. Check that GPS is on, or type your address instead.");
  }
}

/** The address at a point, using the phone's own lookup. Nulls where it doesn't know (always, in a browser). */
export async function addressAt(p: Point): Promise<{ line: string | null; area: string | null; pincode: string | null }> {
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng });
    const join = (...parts: (string | null | undefined)[]) => [...new Set(parts.filter(Boolean))].join(', ') || null;
    return {
      line: join(a?.streetNumber, a?.street),
      area: join(a?.district, a?.city ?? a?.subregion),
      pincode: /^[1-9]\d{5}$/.test(a?.postalCode ?? '') ? a!.postalCode : null,
    };
  } catch {
    return { line: null, area: null, pincode: null };
  }
}

/** Find a typed address on the map, or null. Never holds up saving for long. */
export async function pointOf(address: string): Promise<Point | null> {
  const lookup = Location.geocodeAsync(address).then(
    ([r]) => (r ? { lat: r.latitude, lng: r.longitude } : null),
    () => null
  );
  return Promise.race([lookup, new Promise<null>((done) => setTimeout(() => done(null), 4000))]);
}
