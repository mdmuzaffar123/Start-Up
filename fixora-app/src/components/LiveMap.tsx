import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { color as C, radius } from '@/theme/tokens';
import { Scooter } from '@/components/Scooter';
import type { Point } from '@/lib/location';

/** False in the browser, which has no native map. */
export const hasLiveMap = true;

const at = (p: Point) => ({ latitude: p.lat, longitude: p.lng });

/** A real map with the customer's home and, on the way, the professional. */
export function LiveMap({ home, pro, height }: { home: Point; pro: Point | null; height: number }) {
  const map = useRef<MapView>(null);

  // Keep both in view as the professional gets closer.
  const show = () => {
    if (pro) map.current?.fitToCoordinates([at(home), at(pro)], { edgePadding: { top: 70, right: 60, bottom: 50, left: 60 }, animated: true });
  };
  useEffect(show, [pro?.lat, pro?.lng, height]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MapView
      ref={map}
      style={{ height, width: '100%' }}
      initialRegion={{ ...at(home), latitudeDelta: 0.02, longitudeDelta: 0.02 }}
      onMapReady={show}
      toolbarEnabled={false}
    >
      <Marker coordinate={at(home)} title="Your home" pinColor={C.accent} />
      {pro && (
        <Marker coordinate={at(pro)} title="Your professional" anchor={{ x: 0.5, y: 0.5 }}>
          <View style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: C.surface, borderWidth: 2, borderColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
            <Scooter />
          </View>
        </Marker>
      )}
    </MapView>
  );
}
