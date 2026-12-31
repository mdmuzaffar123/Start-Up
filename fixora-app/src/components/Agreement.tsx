import React from 'react';
import { router } from 'expo-router';
import { color as C } from '@/theme/tokens';
import { Text } from '@/components/ui';

/** Shown under the button that logs someone in. */
export function Agreement() {
  return (
    <Text variant="caption" center color={C.muted} style={{ marginBottom: 8 }}>
      By continuing you agree to Fixora's{' '}
      <Text variant="caption" accessibilityRole="link" color={C.brandDark} onPress={() => router.push('/terms')}>Terms</Text> and{' '}
      <Text variant="caption" accessibilityRole="link" color={C.brandDark} onPress={() => router.push('/privacy')}>Privacy Policy</Text>.
    </Text>
  );
}
