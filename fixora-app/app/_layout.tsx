import React, { useEffect, useRef, useState } from 'react';
import { Stack, router, usePathname } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState, View } from 'react-native';
import { SplashScreen } from '@/components/SplashScreen';
import { useCatalog } from '@/store/catalog';
import { useAuth } from '@/store/auth';
import { useLang } from '@/store/i18n';
import { useBooking } from '@/store/booking';
import { useAddresses, useDefaultAddress } from '@/store/addresses';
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
import { countVisit } from '@/lib/visit';
import * as WebBrowser from 'expo-web-browser';
import { Arrival } from '@/components/Arrival';
import { FloatingBars } from '@/components/FloatingBars';
import { Waking } from '@/components/Waking';

// In the web preview, Google's page opens in a pop-up. This closes it when it comes back here.
WebBrowser.maybeCompleteAuthSession();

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
    Promise.all([useAuth.getState().restore(), useLang.getState().restore()]).finally(() => {
      setSessionReady(true);
      countVisit();
    });
    // Phones keep the app in memory for days, so coming back to it counts too, and prices may have changed.
    const back = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      countVisit();
      useCatalog.getState().hydrate(60_000);
    });
    return () => {
      clearTimeout(id);
      back.remove();
    };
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

  const pathname = usePathname();
  const working = useRef(false);
  working.current = pathname.startsWith('/partner');

  // Whenever the session ends (log out, or the server rejects it), go to login.
  // Professionals have their own way in, which brings them back to their jobs.
  useEffect(() => {
    if (!ready) return;
    const toLogin = () => {
      if (router.canDismiss()) router.dismissAll();
      router.replace(working.current ? '/partner' : '/login');
    };
    return useAuth.subscribe((s, prev) => {
      if (prev.token && !s.token) toLogin();
    });
  }, [ready]);

  // Someone opening the app straight into Home sees where we'll come to, once.
  const address = useDefaultAddress();
  const [arriving, setArriving] = useState(false);
  const decided = useRef(false);
  if (ready && !decided.current) {
    decided.current = true;
    if (token && address && pathname === '/') setArriving(true);
  }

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
            <Stack.Screen name="social" options={{ animation: 'none' }} />
            <Stack.Screen name="location" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="profile-edit" options={{ presentation: 'modal' }} />
            {/* A sheet over the screen that asked for the payment; it animates itself. */}
            <Stack.Screen name="pay" options={{ presentation: 'transparentModal', animation: 'none', gestureEnabled: false, contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="refer" />
            <Stack.Screen name="reschedule" />
            <Stack.Screen name="saved" />
            <Stack.Screen name="language" />
            <Stack.Screen name="terms" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="checkout" options={{ presentation: 'modal' }} />
          </Stack>
          <FloatingBars />
          <Waking />
          {arriving && !!address && <Arrival address={`${address.label} · ${address.area}`} onDone={() => setArriving(false)} />}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
