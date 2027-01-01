import React, { useRef, useEffect, useState } from 'react';
import { View, Pressable, ScrollView, Animated, Easing, Dimensions, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row, Avatar, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { InvoiceButton } from '@/components/InvoiceButton';
import { Scooter } from '@/components/Scooter';
import { LiveMap, hasLiveMap } from '@/components/LiveMap';
import { activeBooking, bookingTitle, paymentLine, useBooking } from '@/store/booking';
import { useAccount } from '@/store/account';
import { pay } from '@/store/payment';
import { notify } from '@/lib/dialog';
import { inr } from '@/lib/money';
import type { Booking, BookingStatus } from '@/lib/bookings';
import { formatMoment, formatSlot } from '@/lib/slots';

const FLOW: BookingStatus[] = ['confirmed', 'assigned', 'on_the_way', 'in_progress', 'completed'];

const HEADLINE: Record<BookingStatus, string> = {
  confirmed: 'Finding your professional',
  assigned: 'Your professional is assigned',
  on_the_way: 'On the way to you',
  in_progress: 'Work in progress',
  completed: 'Job complete',
  cancelled: 'Booking cancelled',
};

function trackSteps(b: Booking) {
  const title: Partial<Record<BookingStatus, string>> = {
    confirmed: 'Booking confirmed',
    assigned: b.proName ? `${b.proName} assigned to your job` : 'Professional assigned',
    on_the_way: 'On the way to your address',
    in_progress: 'Service started',
    completed: 'Service completed',
  };
  const now = FLOW.indexOf(b.status);
  const moving = b.status === 'on_the_way' || b.status === 'in_progress';
  return FLOW.map((s, i) => ({
    title: title[s]!,
    time: b.history[s] ? formatMoment(b.history[s]!) : s === 'in_progress' ? 'Pending start code' : 'Pending',
    state: i === now && moving ? 'live' : i <= now ? 'done' : 'todo',
  }));
}

const REFRESH_MS = 10000;

const pillShadow = { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 } as const;

export default function Track() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const bookings = useBooking((s) => s.bookings);
  const error = useBooking((s) => s.error);
  const booking = code ? bookings?.find((b) => b.code === code) : activeBooking(bookings);

  useEffect(() => {
    const { refresh } = useBooking.getState();
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  if (!booking) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        <Text variant="body" center color={C.muted}>{bookings ? 'There is no booking to track.' : error ?? 'Loading your booking…'}</Text>
        <Button title="My bookings" onPress={() => router.replace('/(tabs)/bookings')} />
      </SafeAreaView>
    );
  }
  return <TrackBooking booking={booking} />;
}

function TrackBooking({ booking }: { booking: Booking }) {
  const steps = trackSteps(booking);
  const pro = booking.proName;
  const beforeStart = ['confirmed', 'assigned', 'on_the_way'].includes(booking.status);
  const { width: W, height: WH } = Dimensions.get('window');
  const [expanded, setExpanded] = useState(false);
  // Map stays compact; the user can maximise it with the button on the map.
  const MAP_H = expanded ? Math.round(WH * 0.62) : 210;
  // The rider only drives while the job is actually in transit ("on the way").
  const riding = booking.status === 'on_the_way';
  const pts = [
    { x: W * 0.14, y: MAP_H * 0.92 },
    { x: W * 0.14, y: MAP_H * 0.52 },
    { x: W * 0.52, y: MAP_H * 0.52 },
    { x: W * 0.52, y: MAP_H * 0.30 },
  ];
  const home = { x: W * 0.52, y: MAP_H * 0.22 };
  const routeD = `M${pts[0].x} ${pts[0].y} L${pts[1].x} ${pts[1].y} L${pts[2].x} ${pts[2].y} L${pts[3].x} ${pts[3].y}`;
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.ground }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <View style={{ height: MAP_H, backgroundColor: '#E4EAE4' }}>
          {hasLiveMap && booking.lat != null && booking.lng != null ? (
            <LiveMap home={{ lat: booking.lat, lng: booking.lng }} pro={booking.proLocation} height={MAP_H} />
          ) : (
          <>
          <Svg width={W} height={MAP_H} viewBox={`0 0 ${W} ${MAP_H}`} fill="none">
            <Rect width={W} height={MAP_H} fill="#E4EAE4" />
            {[0.30, 0.52, 0.78].map((f, i) => (
              <Path key={`h${i}`} d={`M0 ${MAP_H * f} H${W}`} stroke="#EDF0EA" strokeWidth={18} />
            ))}
            {[0.14, 0.52, 0.84].map((f, i) => (
              <Path key={`v${i}`} d={`M${W * f} 0 V${MAP_H}`} stroke="#EDF0EA" strokeWidth={18} />
            ))}
            <Rect x={W * 0.30} y={MAP_H * 0.60} width={W * 0.26} height={MAP_H * 0.14} rx={6} fill="#CFE0D2" />
            <Rect x={W * 0.60} y={MAP_H * 0.30} width={W * 0.26} height={MAP_H * 0.16} rx={6} fill="#D6E3D6" />
            <Path d={routeD} stroke={C.brand} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 12" />
            <Circle cx={pts[0].x} cy={pts[0].y} r={11} fill={C.surface} />
            <Circle cx={pts[0].x} cy={pts[0].y} r={6} fill={C.brand} />
          </Svg>

          {/* Destination */}
          <View style={{ position: 'absolute', width: 90, left: home.x - 45, top: home.y - 64, alignItems: 'center' }}>
            <View style={{ backgroundColor: C.ink, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, marginBottom: 5 }}>
              <Text variant="caption" color={C.surface} style={{ fontFamily: 'Inter_600SemiBold' }}>Your home</Text>
            </View>
            <Svg width={28} height={36} viewBox="0 0 30 38" fill="none">
              <Path d="M15 37s12-13.4 12-22A12 12 0 1 0 3 15c0 8.6 12 22 12 22Z" fill={C.accent} />
              <Circle cx={15} cy={15} r={5} fill={C.surface} />
            </Svg>
          </View>

          {/* Worker riding in — animates only while the job is on the way */}
          {(riding || booking.status === 'in_progress') && <Rider pts={pts} riding={riding} />}
          </>
          )}

          <Pressable accessibilityLabel="Go back" onPress={() => router.replace('/(tabs)')} style={{ position: 'absolute', top: 16, left: 18, width: 40, height: 40, borderRadius: radius.pill, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', ...pillShadow }}>
            <Icon name="back" size={18} />
          </Pressable>

          <Pressable
            accessibilityLabel={expanded ? 'Shrink map' : 'Maximise map'}
            onPress={() => setExpanded((v) => !v)}
            style={{ position: 'absolute', top: 16, right: 18, width: 40, height: 40, borderRadius: radius.pill, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', ...pillShadow }}
          >
            <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
              {expanded ? (
                <Path d="M9 4v5H4M20 15h-5v5M15 4v5h5M4 15h5v5" stroke={C.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <Path d="M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5" stroke={C.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              )}
            </Svg>
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1, backgroundColor: C.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18 }}
          contentContainerStyle={{ paddingHorizontal: space.screen, paddingTop: 18, paddingBottom: 28 }}
          showsVerticalScrollIndicator={false}
        >
          <Row style={{ gap: 10, marginBottom: 14 }}>
            <View style={{ width: 9, height: 9, borderRadius: radius.pill, backgroundColor: booking.status === 'cancelled' ? C.danger : C.success }} />
            <Text variant="h2">{HEADLINE[booking.status]}</Text>
          </Row>
          {riding && (
            <Text variant="small" color={C.muted} style={{ marginTop: -6, marginBottom: 14 }}>
              {booking.proLocation?.etaMinutes != null
                ? `About ${booking.proLocation.etaMinutes} min away · ${booking.proLocation.distanceKm} km`
                : 'Their live position will show here when their phone shares it.'}
            </Text>
          )}

          <Row style={{ gap: 13, paddingBottom: 16, borderBottomWidth: 1, borderColor: C.hairline }}>
            <Avatar initials={pro ? pro.split(' ').map((w) => w[0]).join('').slice(0, 2) : '?'} size={52} bg={C.brandSoft} fg={C.brandDark} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" style={{ fontSize: 15 }}>{pro ?? 'Not assigned yet'}</Text>
              <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{bookingTitle(booking)}</Text>
              <Text variant="caption" color={C.brandDark} style={{ fontFamily: 'Inter_600SemiBold', marginTop: 3 }}>{formatSlot(booking)} · {booking.code}</Text>
            </View>
          </Row>

          <Row style={{ gap: 9, marginTop: 14, marginBottom: 18 }}>
            <Pressable accessibilityLabel={booking.proPhone ? `Call ${pro}` : 'Contact support'} onPress={() => (booking.proPhone ? Linking.openURL(`tel:${booking.proPhone}`) : router.push('/support'))} style={{ flex: 1, height: 42, borderRadius: radius.md, backgroundColor: C.brand, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
              <Icon name="phone" size={16} color={C.surface} /><Text variant="smallStrong" color={C.surface}>{booking.proPhone ? 'Call' : 'Support'}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(tabs)/assistant')} style={{ flex: 1, height: 42, borderRadius: radius.md, borderWidth: 1.5, borderColor: C.borderStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
              <Icon name="chat" size={16} /><Text variant="smallStrong">Chat</Text>
            </Pressable>
          </Row>

          <Pressable onPress={() => router.push('/(tabs)/assistant')} style={{ flexDirection: 'row', gap: 11, alignItems: 'center', backgroundColor: C.accentSoft, borderRadius: radius.card, padding: 13, marginBottom: 16 }}>
            <View style={{ width: 36, height: 36, borderRadius: radius.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="sparkle" size={19} color={C.surface} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">{pro ? `Can't reach ${pro.split(' ')[0]}?` : 'Need help with this booking?'}</Text>
              <Text variant="caption" color="#7A4A20" style={{ marginTop: 2 }}>Chat with the Fixora Assistant.</Text>
            </View>
            <Icon name="chevron" size={16} color={C.accentInk} />
          </Pressable>

          {booking.status !== 'cancelled' && steps.map((s, i) => (
            <Row key={s.title} style={{ gap: 13, alignItems: 'flex-start' }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 13, height: 13, borderRadius: radius.pill, backgroundColor: s.state === 'live' ? C.surface : s.state === 'done' ? C.brand : C.border, borderWidth: s.state === 'live' ? 3.5 : 0, borderColor: C.brand, marginTop: 3 }} />
                {i < steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 16, backgroundColor: s.state === 'done' ? C.brandEdge : C.border }} />}
              </View>
              <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 14 : 0 }}>
                <Text variant="smallStrong" color={s.state === 'todo' ? C.faint : C.ink}>{s.title}</Text>
                <Text variant="caption" color={C.faint} style={{ marginTop: 2 }}>{s.time}</Text>
              </View>
            </Row>
          ))}

          {beforeStart && (
            <View style={{ backgroundColor: C.brandDark, borderRadius: radius.card, padding: 16, marginTop: 6 }}>
              <Text variant="caption" color={C.brandMint}>Start code: share it only when they arrive</Text>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: C.surface, letterSpacing: 6, marginTop: 4 }}>{booking.startOtp}</Text>
            </View>
          )}

          {booking.status !== 'cancelled' && <PaymentCard booking={booking} />}

          {booking.status === 'completed' && (booking.rating ? (
            <InvoiceButton booking={booking} title="Download invoice (PDF)" full style={{ marginTop: 14 }} />
          ) : (
            <Button title="Rate this visit" full style={{ marginTop: 14 }} onPress={() => router.push({ pathname: '/rate', params: { code: booking.code } })} />
          ))}

        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function PaymentCard({ booking }: { booking: Booking }) {
  const account = useAccount((s) => s.account);
  const [busy, setBusy] = useState(false);
  const due = booking.paymentStatus === 'due';
  const settle = async (method: 'online' | 'wallet') => {
    setBusy(true);
    try {
      await pay({ purpose: 'booking', bookingCode: booking.code, method });
    } catch (e) {
      notify("Couldn't take the payment", (e as Error).message);
    }
    setBusy(false);
  };
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: radius.card, padding: 14, marginTop: 14 }}>
      <Row style={{ justifyContent: 'space-between', gap: 10 }}>
        <Text variant="small" color={C.muted} style={{ flex: 1 }}>{paymentLine(booking)}</Text>
        <Text variant="price" style={{ fontSize: 16 }}>{inr(booking.total)}</Text>
      </Row>
      {due && (
        <Row style={{ gap: 9, marginTop: account?.onlinePayments ? 12 : 0 }}>
          {account?.onlinePayments && <Button title="Pay online" disabled={busy} style={{ flex: 1, minHeight: 42 }} onPress={() => settle('online')} />}
          {!!account && account.wallet >= booking.total && <Button title="Use wallet" kind="secondary" disabled={busy} style={{ flex: 1, minHeight: 42 }} onPress={() => settle('wallet')} />}
        </Row>
      )}
    </View>
  );
}

function Rider({ pts, riding }: { pts: { x: number; y: number }[]; riding: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!riding) {
      // Not in transit — park the rider at the destination, no movement.
      t.stopAnimation();
      t.setValue(1);
      return;
    }
    t.setValue(0);
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: 6500, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [t, riding]);

  const seg: number[] = [];
  for (let i = 1; i < pts.length; i++) seg.push(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = seg.reduce((a, b) => a + b, 0) || 1;
  const input = [0];
  let acc = 0;
  for (const s of seg) { acc += s; input.push(acc / total); }

  const translateX = t.interpolate({ inputRange: input, outputRange: pts.map((p) => p.x) });
  const translateY = t.interpolate({ inputRange: input, outputRange: pts.map((p) => p.y) });
  const tilt = t.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: ['5deg', '-3deg', '5deg', '-3deg', '5deg'],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX }, { translateY }] }}
    >
      <View style={{ marginLeft: -24, marginTop: -24, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        {riding && <RiderPulse />}
        <Animated.View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: C.surface,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: C.brand,
            transform: [{ rotate: tilt }],
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
            elevation: 6,
          }}
        >
          <Scooter />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function RiderPulse() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1600, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: C.brand,
        opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
        transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
      }}
    />
  );
}
