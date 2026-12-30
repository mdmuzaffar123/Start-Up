import React, { useRef, useEffect, useState } from 'react';
import { View, Pressable, ScrollView, Animated, Easing, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';

const steps = [
  { title: 'Booking confirmed', time: 'Today, 10:42 AM', state: 'done' },
  { title: 'Rohit assigned to your job', time: 'Today, 10:58 AM', state: 'done' },
  { title: 'On the way to your address', time: '2.4 km away · 12 min', state: 'live' },
  { title: 'Service started', time: 'Pending start OTP', state: 'todo' },
];

const pillShadow = { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 } as const;

export default function Track() {
  const { width: W, height: WH } = Dimensions.get('window');
  const [expanded, setExpanded] = useState(false);
  // Map stays compact; the user can maximise it with the button on the map.
  const MAP_H = expanded ? Math.round(WH * 0.62) : 210;
  // The rider only drives while the job is actually in transit ("on the way").
  const riding = steps.some((s) => s.state === 'live');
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
          <Rider pts={pts} riding={riding} />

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
            <View style={{ width: 9, height: 9, borderRadius: radius.pill, backgroundColor: C.success }} />
            <Text variant="h2">Arriving in 12 min</Text>
          </Row>

          <Row style={{ gap: 13, paddingBottom: 16, borderBottomWidth: 1, borderColor: C.hairline }}>
            <Avatar initials="RK" size={52} bg={C.brandSoft} fg={C.brandDark} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" style={{ fontSize: 15 }}>Rohit Kumar</Text>
              <Row style={{ gap: 6, marginTop: 3 }}>
                <Icon name="star" size={12} color={C.warn} filled />
                <Text variant="small" style={{ fontFamily: 'Inter_600SemiBold' }}>4.91</Text>
                <Text variant="small" color={C.faint}>· 1,842 jobs · 6 yrs</Text>
              </Row>
              <Text variant="caption" color={C.brandDark} style={{ fontFamily: 'Inter_600SemiBold', marginTop: 3 }}>Police verified · Deep-clean certified</Text>
            </View>
          </Row>

          <Row style={{ gap: 9, marginTop: 14, marginBottom: 18 }}>
            <Pressable onPress={() => router.push('/support')} style={{ flex: 1, height: 42, borderRadius: radius.md, backgroundColor: C.brand, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
              <Icon name="phone" size={16} color={C.surface} /><Text variant="smallStrong" color={C.surface}>Call</Text>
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
              <Text variant="smallStrong">Can't reach Rohit?</Text>
              <Text variant="caption" color="#7A4A20" style={{ marginTop: 2 }}>Chat with our AI assistant — we'll ping him or reassign a nearby pro.</Text>
            </View>
            <Icon name="chevron" size={16} color={C.accentInk} />
          </Pressable>

          {steps.map((s, i) => (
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

          <View style={{ backgroundColor: C.brandDark, borderRadius: radius.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color={C.brandMint}>Share this code only when they arrive</Text>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: C.surface, letterSpacing: 6, marginTop: 4 }}>7314</Text>
            </View>
            <Pressable onPress={() => router.push('/rate')} style={{ borderWidth: 1, borderColor: '#2E7A6B', borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 8 }}>
              <Text variant="smallStrong" color={C.surface}>Details</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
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

function Scooter() {
  return (
    <Svg width={30} height={24} viewBox="0 0 48 38" fill="none">
      {/* scooter */}
      <Circle cx={11} cy={31} r={5.5} fill="none" stroke={C.brand} strokeWidth={3} />
      <Circle cx={38} cy={31} r={5.5} fill="none" stroke={C.brand} strokeWidth={3} />
      <Path d="M11 31 H25" stroke={C.brand} strokeWidth={3} strokeLinecap="round" />
      <Path d="M25 31 L33 18" stroke={C.brand} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M30 18 H38" stroke={C.brand} strokeWidth={3} strokeLinecap="round" />
      <Path d="M33 18 L38 31" stroke={C.brand} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {/* rider */}
      <Circle cx={22} cy={9} r={4} fill={C.ink} />
      <Path d="M22 13 L25 23" stroke={C.ink} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M24 16 L32 18" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M25 23 L18 30" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M25 23 H18" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" />
    </Svg>
  );
}
