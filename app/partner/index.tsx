import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Card, Row, Button, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';

const jobs = [
  { time: '11:00', dur: '5 hrs', name: 'Deep cleaning — 2 BHK', area: 'Sector 62 · 3.1 km', status: 'Next', pillFg: C.accentInk, pillBg: C.accentSoft, bar: C.accent, dim: false },
  { time: '16:30', dur: '90 min', name: 'Sofa shampoo — 3 seater', area: 'Sector 61 · 1.8 km', status: 'Accepted', pillFg: C.brandDark, pillBg: C.brandSoft, bar: C.brandEdge, dim: false },
  { time: '18:30', dur: '75 min', name: 'Bathroom deep clean', area: 'Sector 59 · 4.2 km', status: 'Accepted', pillFg: C.brandDark, pillBg: C.brandSoft, bar: C.brandEdge, dim: false },
  { time: '08:00', dur: '5 hrs', name: 'Deep cleaning — 3 BHK (done)', area: 'completed 10:14', status: 'Paid', pillFg: C.success, pillBg: C.successSoft, bar: C.border, dim: true },
];

const score = [
  { value: '4.91', label: 'Rating (90 days)', fg: C.ink },
  { value: '94%', label: 'Acceptance rate', fg: C.success },
  { value: '97%', label: 'On-time arrival', fg: C.success },
];

export default function PartnerHome() {
  const [online, setOnline] = useState(true);
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.ground }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: C.dark, paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 18 }}>
        <Row style={{ gap: 12, marginBottom: 16 }}>
          <Avatar initials="RK" size={42} bg={C.accent} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" color={C.surface} style={{ fontSize: 15 }}>Rohit Kumar</Text>
            <Text variant="caption" color={C.onDarkFaint} style={{ marginTop: 2 }}>Cleaning specialist · Noida zone 3</Text>
          </View>
          <Pressable accessibilityLabel="Customer app" onPress={() => router.replace('/(tabs)')} style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: C.dark2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bell" size={18} color={C.surface} />
          </Pressable>
        </Row>

        <View style={{ backgroundColor: C.dark2, borderRadius: radius.card, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" color={C.surface}>{online ? 'You are online' : 'You are offline'}</Text>
            <Text variant="caption" color={online ? C.brandMint : C.onDarkFaint} style={{ marginTop: 3 }}>
              {online ? 'Receiving jobs within 6 km of Sector 62' : 'No new jobs will be sent to you'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: online }}
            accessibilityLabel="Go online"
            onPress={() => setOnline((v) => !v)}
            style={{ width: 54, height: 31, borderRadius: radius.pill, backgroundColor: online ? C.brand : '#3A403B', justifyContent: 'center' }}
          >
            <View style={{ width: 25, height: 25, borderRadius: radius.pill, backgroundColor: C.surface, marginLeft: online ? 26 : 3 }} />
          </Pressable>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 14, paddingBottom: insets.bottom + 20 }}>
        <Row style={{ gap: 12, marginHorizontal: space.lg, marginBottom: 12 }}>
          <View style={{ flex: 1, backgroundColor: C.brandDark, borderRadius: radius.card, padding: 15 }}>
            <Text variant="caption" color={C.brandMint}>Today's earnings</Text>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: C.surface, marginTop: 4 }}>₹1,840</Text>
            <Text variant="caption" color={C.brandMint} style={{ marginTop: 3 }}>3 jobs · 7h 20m</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.surface, borderRadius: radius.card, padding: 15 }}>
            <Text variant="caption" color={C.muted}>This week</Text>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: C.ink, marginTop: 4 }}>₹9,260</Text>
            <Text variant="caption" color={C.success} style={{ marginTop: 3 }}>+18% vs last week</Text>
          </View>
        </Row>

        <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12, borderWidth: 1.5, borderColor: C.accent }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <Text variant="overline" color={C.accentInk}>Next job · starts in 42 min</Text>
            <Text variant="price" style={{ fontSize: 15 }}>₹620</Text>
          </Row>
          <Text variant="bodyStrong" style={{ fontSize: 15 }}>Deep cleaning — 2 BHK + 2 bathrooms</Text>
          <Text variant="small" color={C.muted} style={{ marginTop: 5 }}>Skyline Residency, Block B, Sector 62 · 3.1 km · with Imran S.</Text>
          <Row style={{ gap: 9, marginTop: 14 }}>
            <Button title="Job details" kind="secondary" style={{ flex: 1, minHeight: 44 }} onPress={() => router.push('/partner/job')} />
            <Button title="Navigate" kind="accent" left={<Icon name="navigate" size={16} color={C.surface} />} style={{ flex: 1, minHeight: 44 }} onPress={() => router.push('/partner/active')} />
          </Row>
        </Card>

        <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 13 }}>
            <Text variant="h3">Today's schedule</Text>
            <Text variant="small" color={C.muted}>4 jobs</Text>
          </Row>
          {jobs.map((j, i) => (
            <Pressable key={i} onPress={() => router.push('/partner/job')} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, borderBottomWidth: i < jobs.length - 1 ? 1 : 0, borderColor: C.hairline }}>
              <View style={{ width: 54, alignItems: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13.5, color: j.dim ? C.hint : C.ink }}>{j.time}</Text>
                <Text variant="caption" color={C.hint} style={{ marginTop: 2 }}>{j.dur}</Text>
              </View>
              <View style={{ width: 3, alignSelf: 'stretch', borderRadius: radius.pill, backgroundColor: j.bar }} />
              <View style={{ flex: 1 }}>
                <Text variant="smallStrong">{j.name}</Text>
                <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{j.area}</Text>
              </View>
              <View style={{ backgroundColor: j.pillBg, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text variant="caption" color={j.pillFg} style={{ fontFamily: 'Inter_700Bold' }}>{j.status}</Text>
              </View>
            </Pressable>
          ))}
        </Card>

        <Card raised style={{ marginHorizontal: space.lg }}>
          <Text variant="h3" style={{ marginBottom: 13 }}>Your scorecard</Text>
          <Row style={{ gap: 10 }}>
            {score.map((s) => (
              <View key={s.label} style={{ flex: 1, backgroundColor: C.ground, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: s.fg }}>{s.value}</Text>
                <Text variant="caption" center color={C.muted} style={{ marginTop: 3 }}>{s.label}</Text>
              </View>
            ))}
          </Row>
          <Text variant="small" color={C.muted} style={{ marginTop: 13 }}>
            Keep acceptance above 85% and rating above 4.7 to stay in the Priority pool and get first pick of weekend slots.
          </Text>
          <Button title="View earnings & payout" kind="secondary" full style={{ marginTop: 14, minHeight: 46 }} onPress={() => router.push('/partner/earnings')} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
