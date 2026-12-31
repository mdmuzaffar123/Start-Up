import React from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { color as C, space } from '@/theme/tokens';
import { Text, Button } from '@/components/ui';

/** Banks don't let their pages load inside another website, so the web preview opens a tab. */
export function PayPage({ url }: { url: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: space.xxl }}>
      <ActivityIndicator color={C.brand} />
      <Text variant="body" center color={C.muted}>Finish on the secure payment page. This updates by itself.</Text>
      <Button title="Open the payment page" onPress={() => Linking.openURL(url)} />
    </View>
  );
}
