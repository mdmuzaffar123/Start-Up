import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Redirect, router } from 'expo-router';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Button, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useAuth } from '@/store/auth';

export default function Onboarding() {
  // Read once: this screen stays mounted under the login flow, and must not
  // redirect when the user logs in from there.
  const [session] = useState(() => useAuth.getState());
  if (session.token) return <Redirect href={session.user?.role === 'partner' ? '/partner' : '/(tabs)'} />;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.brandDark }}>
      <StatusBar style="light" />

      <View style={{ flex: 1, paddingHorizontal: 28, paddingTop: 24, gap: 28 }}>
        <Row style={{ gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: radius.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="wrench" size={18} color={C.surface} />
          </View>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: C.surface, letterSpacing: -0.4 }}>Fixora</Text>
        </Row>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Hero />
        </View>
      </View>

      <View style={{ backgroundColor: C.ground, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 28, paddingTop: 32, paddingBottom: 24, gap: 18 }}>
        <Row style={{ gap: 6 }}>
          <View style={{ width: 22, height: 7, borderRadius: radius.pill, backgroundColor: C.brand }} />
          <Dot /><Dot />
        </Row>

        <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 29, lineHeight: 33, color: C.ink, letterSpacing: -0.7 }}>
          Home repairs,{'\n'}done right the{'\n'}first time.
        </Text>
        <Text variant="body" color={C.muted}>
          Verified partners, fixed upfront prices and a 30-day service guarantee — booked in under a minute.
        </Text>

        <View style={{ gap: 12, marginTop: 4 }}>
          <Button title="Continue as Customer" full onPress={() => router.push('/login')} />
          <Button
            title="Continue as Partner"
            kind="secondary"
            full
            right={<Icon name="chevron" size={16} color={C.ink} />}
            onPress={() => router.push('/partner')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Dot() {
  return <View style={{ width: 7, height: 7, borderRadius: radius.pill, backgroundColor: '#C9CFC9' }} />;
}

function Hero() {
  return (
    <Svg width={286} height={236} viewBox="0 0 286 236" fill="none">
      <Circle cx={143} cy={112} r={104} fill={C.brand} />
      <Path d="M54 118 143 50l89 68" stroke={C.ground} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M74 104v76a4 4 0 0 0 4 4h130a4 4 0 0 0 4-4v-76" stroke={C.ground} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={92} y={124} width={38} height={30} rx={3} stroke={C.brandMint} strokeWidth={3} />
      <Path d="M111 124v30M92 139h38" stroke={C.brandMint} strokeWidth={2} />
      <Path d="M156 184v-40a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v40" stroke={C.ground} strokeWidth={3.5} strokeLinejoin="round" />
      <Circle cx={181} cy={164} r={3} fill={C.accent} />
      <Rect x={178} y={188} width={56} height={38} rx={6} fill={C.accent} />
      <Path d="M196 188v-6a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v6" stroke={C.brandDark} strokeWidth={3} strokeLinecap="round" />
      <Path d="M178 203h56" stroke={C.brandDark} strokeWidth={3} />
      <Path d="M44 196h198" stroke={C.ground} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}
