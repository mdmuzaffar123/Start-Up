import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color as C, radius } from '@/theme/tokens';
import { Text } from '@/components/ui';
import { useWaking } from '@/lib/reach';

/** Says why things take longer, while a sleeping server wakes up. */
export function Waking() {
  const waking = useWaking((s) => s.waking);
  const { top } = useSafeAreaInsets();
  if (!waking) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: top + 10, left: 20, right: 20, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.ink, borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 18 }}>
        <ActivityIndicator size="small" color={C.surface} />
        <Text variant="smallStrong" color={C.surface}>Connecting to Fixora… up to a minute</Text>
      </View>
    </View>
  );
}
