import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { color as C } from '@/theme/tokens';
import { Text } from '@/components/ui';

const GIVE_UP_MS = 8000;

/** Shown for a moment on the way back from Google or Apple, while the login screen finishes the job. */
export default function Social() {
  useEffect(() => {
    // Still here? The app was restarted meanwhile, or the login didn't work.
    const id = setTimeout(() => router.dismissTo('/login'), GIVE_UP_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <ActivityIndicator size="large" color={C.brand} />
      <Text variant="body" color={C.muted}>Logging you in…</Text>
    </View>
  );
}
