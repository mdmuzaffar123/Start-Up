import React, { useEffect } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useBooking } from '@/store/booking';

const kv = [
  { k: 'Service', v: 'Deep cleaning — 2 BHK (Standard) + 2 × Bathroom deep clean' },
  { k: 'When', v: 'Wed, 31 Dec · 11:00 AM – 4:00 PM' },
  { k: 'Where', v: 'B-404, Skyline Residency, Sector 62, Noida 201309' },
  { k: 'Payment', v: '₹3,805 · pay after service' },
];

const steps = [
  { title: 'Professional assigned', desc: 'Name, photo and rating shared by 9:00 AM on 31 Dec.', done: true },
  { title: 'Live tracking opens', desc: 'Follow them on the map once they leave for your address.', done: false },
  { title: 'Share the start OTP', desc: 'A 4-digit code starts the job — never share before they arrive.', done: false },
  { title: 'Inspect, then pay', desc: 'Check the work against the checklist, then pay and rate.', done: false },
];

export default function Confirmed() {
  useEffect(() => {
    useBooking.getState().start({ id: 'FIX-2A7K41', pro: 'Rohit', service: 'Deep cleaning', etaMin: 12, icon: 'truck' });
  }, []);
  return (
    <Screen
      edges={['top']}
      footer={
        <Row style={{ gap: 10 }}>
          <Button title="Back to home" kind="secondary" style={{ flex: 1 }} onPress={() => router.replace('/(tabs)')} />
          <Button title="Track booking" style={{ flex: 1 }} onPress={() => router.replace('/track')} />
        </Row>
      }
    >
      <View style={{ backgroundColor: C.brandDark, paddingHorizontal: space.xxl, paddingVertical: 36, alignItems: 'center', marginBottom: 14 }}>
        <View style={{ width: 72, height: 72, borderRadius: radius.pill, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
          <Icon name="check" size={34} color={C.surface} strokeWidth={2.4} />
        </View>
        <Text variant="h1" color={C.surface} center>Booking confirmed</Text>
        <Text variant="small" center color={C.brandMint} style={{ marginTop: 7 }}>
          We're matching a verified professional near Sector 62. You'll get their details 2 hours before the slot.
        </Text>
      </View>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 14 }}>
        <Row style={{ justifyContent: 'space-between', paddingBottom: 13, marginBottom: 13, borderBottomWidth: 1, borderColor: C.border, borderStyle: 'dashed' }}>
          <Text variant="small" color={C.muted}>Booking ID</Text>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13.5 }}>FIX-2A7K41</Text>
        </Row>
        {kv.map((row) => (
          <Row key={row.k} style={{ gap: 12, marginBottom: 11, alignItems: 'flex-start' }}>
            <Text variant="small" color={C.muted} style={{ width: 72 }}>{row.k}</Text>
            <Text variant="small" style={{ flex: 1, fontFamily: 'Inter_500Medium' }}>{row.v}</Text>
          </Row>
        ))}
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 14 }}>
        <Text variant="h3" style={{ marginBottom: 14 }}>What happens next</Text>
        {steps.map((s, i) => (
          <Row key={s.title} style={{ gap: 13, alignItems: 'flex-start' }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 11, height: 11, borderRadius: radius.pill, backgroundColor: s.done ? C.brand : C.brandEdge, marginTop: 4 }} />
              {i < steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 20, backgroundColor: C.brandEdge }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 16 : 0 }}>
              <Text variant="bodyStrong">{s.title}</Text>
              <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{s.desc}</Text>
            </View>
          </Row>
        ))}
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, flexDirection: 'row', gap: 11, alignItems: 'flex-start' }}>
        <Icon name="calendar" size={18} color={C.brand} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Free reschedule until 9:00 AM</Text>
          <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>After that, a ₹100 fee applies.</Text>
        </View>
      </Card>
    </Screen>
  );
}
