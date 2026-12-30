import React from 'react';
import { Stack } from 'expo-router';
import { color as C } from '@/theme/tokens';

export default function PartnerLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ground }, animation: 'slide_from_right' }}>
      <Stack.Screen name="register" />
      <Stack.Screen name="index" />
      <Stack.Screen name="job" options={{ presentation: 'modal' }} />
      <Stack.Screen name="active" />
      <Stack.Screen name="earnings" />
    </Stack>
  );
}
