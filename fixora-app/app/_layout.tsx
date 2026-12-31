import React, { useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { SplashScreen } from '@/components/SplashScreen';
import { useCatalog } from '@/store/catalog';
import { useAuth } from '@/store/auth';
import { useBooking } from '@/store/booking';
import { useAddresses } from '@/store/addresses';
import { usePartner } from '@/store/partner';
import { useAccount } from '@/store/account';
import { usePending } from '@/store/payment';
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

  // Keep the animated splash up until fonts are ready, it has played a beat,
  // and we know whether the user is already logged in.
  const [minPlayed, setMinPlayed] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMinPlayed(true), 2800);
    // Pull the live catalog from the backend while the splash plays.
    useCatalog.getState().hydrate();
    useAuth.getState().restore().finally(() => setSessionReady(true));
    return () => clearTimeout(id);
  }, []);

  const ready = loaded && minPlayed && sessionReady;

  // This data belongs to the logged-in user: load them on login, drop them on logout.
  const token = useAuth((s) => s.token);
  useEffect(() => {
    if (!token) return;
    useBooking.getState().refresh();
    useAddresses.getState().refresh();
    useAccount.getState().refresh();
    return () => {
      useBooking.getState().reset();
      useAddresses.getState().reset();
      usePartner.getState().reset();
      useAccount.getState().reset();
      usePending.setState({ pending: null });
    };
  }, [token]);

  // Whenever the session ends (log out, or the server rejects it), go to login.
  useEffect(() => {
    if (!ready) return;
    const toLogin = () => {
      if (router.canDismiss()) router.dismissAll();
      router.replace('/login');
    };
    return useAuth.subscribe((s, prev) => {
      if (prev.token && !s.token) toLogin();
    });
  }, [ready]);

  if (!ready) {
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
            <Stack.Screen name="pay" options={{ gestureEnabled: false }} />
            <Stack.Screen name="refer" />
            <Stack.Screen name="reschedule" />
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
