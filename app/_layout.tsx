import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { SplashScreen } from '@/components/SplashScreen';
import {
  useFonts,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { color as C } from '@/theme/tokens';
import { ActiveBookingBar } from '@/components/ActiveBookingBar';

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Keep the animated splash up until fonts are ready AND it has played a beat.
  const [minPlayed, setMinPlayed] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMinPlayed(true), 2800);
    return () => clearTimeout(id);
  }, []);

  if (!loaded || !minPlayed) {
    return <SplashScreen />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ground }, animation: 'slide_from_right' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="otp" />
            <Stack.Screen name="location" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="profile-edit" options={{ presentation: 'modal' }} />
            <Stack.Screen name="refer" />
            <Stack.Screen name="saved" />
            <Stack.Screen name="language" />
            <Stack.Screen name="terms" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="checkout" options={{ presentation: 'modal' }} />
          </Stack>
          {/* Floats above every screen; shows only while a booking is live. */}
          <ActiveBookingBar />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
