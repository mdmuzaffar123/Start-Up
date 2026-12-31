import React, { useRef, useEffect } from 'react';
import { View, Pressable, Animated } from 'react-native';
import { router, usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color as C, radius, space } from '@/theme/tokens';
import { Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { tabBarAway, TAB_BAR_HEIGHT } from '@/lib/tabBar';
import { inr } from '@/lib/money';
import { computeBill, useCart } from '@/store/cart';
import { useIsPlus } from '@/store/account';
import { activeBooking, bookingTitle, useBooking } from '@/store/booking';
import type { Booking } from '@/lib/bookings';
import { formatSlot } from '@/lib/slots';

// Routes where the floating bar must NOT appear (onboarding, the tracking
// screen itself, modals, and screens with their own button at the bottom).
const HIDDEN_ROOTS = new Set([
  undefined,
  'login',
  'otp',
  'social',
  'location',
  'track',
  'confirmed',
  'checkout',
  'rate',
  'reschedule',
  'partner',
  'profile-edit',
  'pay',
  'refer',
  'category',
  'service',
  'services',
  'gift-cards',
]);

const REFRESH_MS = 30000;

function headline(b: Booking): string {
  const pro = b.proName?.split(' ')[0] ?? 'Your professional';
  if (b.status === 'assigned') return `${pro} is assigned`;
  if (b.status === 'on_the_way') return `${pro} is on the way`;
  if (b.status === 'in_progress') return `${pro} is working on it`;
  return 'Booking confirmed';
}

/** The live booking and, on Home, the cart. They float above the page and the tab bar. */
export function FloatingBars() {
  const active = activeBooking(useBooking((s) => s.bookings));
  const live = !!active;

  // Keep the status fresh, so the bar goes away by itself when the job is done.
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => useBooking.getState().refresh(), REFRESH_MS);
    return () => clearInterval(id);
  }, [live]);

  const segments = useSegments() as string[];
  usePathname(); // re-render on navigation
  const insets = useSafeAreaInsets();

  const root = segments[0];
  const inTabs = root === '(tabs)';
  const onHome = inTabs && (!segments[1] || segments[1] === 'index');

  // Plus has its own button down there, and the assistant its text box.
  const covered = ['plus', 'assistant'].includes(segments[1]);
  if (HIDDEN_ROOTS.has(root) || covered) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute', left: 0, right: 0, paddingHorizontal: space.screen, gap: 8,
        bottom: (inTabs ? TAB_BAR_HEIGHT + 8 : 16) + insets.bottom,
        transform: [{ translateY: tabBarAway.interpolate({ inputRange: [0, 1], outputRange: [0, TAB_BAR_HEIGHT] }) }],
      }}
    >
      {onHome && <CartBar />}
      {active && <BookingBar active={active} />}
    </Animated.View>
  );
}

function CartBar() {
  const { lines, coupon } = useCart();
  const bill = computeBill(lines, coupon, useIsPlus());
  if (!bill.count) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/checkout')} style={{ backgroundColor: C.dark, borderRadius: radius.card, paddingLeft: 16, paddingRight: 8, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', elevation: 10 }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" color={C.surface}>{inr(bill.itemTotal)}</Text>
        <Text variant="caption" color={C.onDark}>{bill.count} service{bill.count > 1 ? 's' : ''} in your cart</Text>
      </View>
      <View style={{ backgroundColor: C.brand, borderRadius: radius.md, paddingHorizontal: 18, paddingVertical: 11 }}>
        <Text variant="smallStrong" color={C.surface}>View cart</Text>
      </View>
    </Pressable>
  );
}

function BookingBar({ active }: { active: Booking }) {
  return (
      <Pressable
        onPress={() => router.push({ pathname: '/track', params: { code: active.code } })}
        style={{
          backgroundColor: C.brandDark,
          borderRadius: radius.card,
          padding: 13,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          shadowColor: '#000',
          shadowOpacity: 0.22,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}
      >
        <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
          <Pulse />
          <View style={{ width: 38, height: 38, borderRadius: radius.pill, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={active.status === 'on_the_way' ? 'truck' : 'calendar'} size={19} color={C.brandMint} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" color={C.surface}>{headline(active)}</Text>
          <Text variant="small" color={C.brandMint} numberOfLines={1}>{formatSlot(active)} · {bookingTitle(active)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text variant="smallStrong" color={C.surface}>Track</Text>
          <Icon name="chevron" size={16} color={C.surface} />
        </View>
      </Pressable>
  );
}

function Pulse() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(a, { toValue: 1, duration: 1800, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: 38,
        height: 38,
        borderRadius: radius.pill,
        backgroundColor: C.brand,
        opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
        transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }],
      }}
    />
  );
}
