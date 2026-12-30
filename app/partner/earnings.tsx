import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { inrShort } from '@/lib/money';

const raw = [
  { day: 'Mon', v: 1240 }, { day: 'Tue', v: 1620 }, { day: 'Wed', v: 980 },
  { day: 'Thu', v: 1840 }, { day: 'Fri', v: 1420 }, { day: 'Sat', v: 2160 }, { day: 'Sun', v: 0 },
];
const MAX = 2160;

const breakdown = [
  { label: 'Job pay (16 jobs)', value: '₹8,180', neg: false },
  { label: 'Distance pay', value: '₹740', neg: false },
  { label: 'Tips from customers', value: '₹230', neg: false },
  { label: 'Spares reimbursed', value: '₹610', neg: false },
  { label: 'Platform fee (18%)', value: '− ₹1,500', neg: true },
];

const recent = [
  { name: 'Deep cleaning — 3 BHK', meta: 'Today 08:00 · Sector 63 · 4.9★', amount: '₹780' },
  { name: 'Bathroom deep clean × 2', meta: 'Mon 18:30 · Sector 59 · 5.0★', amount: '₹310' },
  { name: 'Sofa shampoo — 5 seater', meta: 'Sun 16:00 · Sector 62 · 4.8★', amount: '₹440' },
  { name: 'Kitchen + chimney degrease', meta: 'Sat 11:00 · Sector 61 · 4.7★', amount: '₹520' },
];

export default function PartnerEarnings() {
  return (
    <Screen
      edges={['top']}
      header={<Header title="Earnings" onBack={() => router.replace('/partner')} right={<Text variant="smallStrong" color={C.brandDark}>Statement</Text>} />}
    >
      <Card style={{ margin: space.lg, marginBottom: 12, backgroundColor: C.dark }}>
        <Text variant="small" color={C.onDarkFaint}>Unsettled balance</Text>
        <Text variant="priceLg" color={C.surface} style={{ fontSize: 32, marginTop: 4 }}>₹9,260</Text>
        <Text variant="caption" color={C.brandMint} style={{ marginTop: 4 }}>Auto-payout to HDFC ••4418 on Mon, 05 Jan</Text>
        <Button title="Instant payout · ₹12 fee" kind="accent" full style={{ marginTop: 16, minHeight: 44 }} />
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 }}>
          <Text variant="h3">This week</Text>
          <Text variant="caption" color={C.muted}>29 Dec – 04 Jan</Text>
        </Row>
        <Row style={{ alignItems: 'flex-end', gap: 7, height: 116 }}>
          {raw.map((d, i) => {
            const isPeak = i === 5;
            return (
              <View key={d.day} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 7, height: '100%' }}>
                <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 9.5, color: C.muted }}>{inrShort(d.v)}</Text>
                <View style={{ width: '100%', height: Math.max(4, Math.round((d.v / MAX) * 78)), backgroundColor: isPeak ? C.brand : d.v === 0 ? C.border : '#9FD2C4', borderTopLeftRadius: 5, borderTopRightRadius: 5 }} />
                <Text style={{ fontSize: 10.5, color: isPeak ? C.ink : C.muted, fontFamily: isPeak ? 'Inter_600SemiBold' : 'Inter_400Regular' }}>{d.day}</Text>
              </View>
            );
          })}
        </Row>
        <Row style={{ gap: 10, marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderColor: C.hairline }}>
          {[{ v: '16', l: 'Jobs done' }, { v: '₹579', l: 'Avg per job' }, { v: '41h', l: 'Hours online' }].map((s) => (
            <View key={s.l} style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 17 }}>{s.v}</Text>
              <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{s.l}</Text>
            </View>
          ))}
        </Row>
      </Card>

      <Card style={{ marginHorizontal: space.lg, marginBottom: 12, borderWidth: 1.5, borderColor: C.brandEdge, backgroundColor: C.brandTint }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 11 }}>
          <Text variant="h3">Weekly bonus</Text>
          <Text variant="price" color={C.brandDark} style={{ fontSize: 15 }}>+₹600</Text>
        </Row>
        <Text variant="small" color={C.brandDark} style={{ marginBottom: 12 }}>Finish 22 jobs with a 4.7+ rating this week to unlock the bonus.</Text>
        <View style={{ height: 9, borderRadius: radius.pill, backgroundColor: '#D9E7E0', overflow: 'hidden' }}>
          <View style={{ height: '100%', width: '73%', backgroundColor: C.brand, borderRadius: radius.pill }} />
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <Text variant="caption" color={C.brandDark}>16 of 22 jobs</Text>
          <Text variant="caption" color={C.brandDark}>6 to go · 2 days left</Text>
        </Row>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>How this week adds up</Text>
        {breakdown.map((b) => (
          <Row key={b.label} style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Text variant="small" color={b.neg ? C.accentInk : C.ink2}>{b.label}</Text>
            <Text variant="small" color={b.neg ? C.accentInk : C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{b.value}</Text>
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.border, borderStyle: 'dashed', paddingTop: 12 }}>
          <Text variant="bodyStrong">Net payout</Text>
          <Text variant="price">₹9,260</Text>
        </Row>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>Recent jobs</Text>
        {recent.map((r, i) => (
          <Row key={i} style={{ gap: 12, paddingVertical: 11, borderBottomWidth: i < recent.length - 1 ? 1 : 0, borderColor: C.hairline }}>
            <View style={{ flex: 1 }}>
              <Text variant="small" style={{ fontFamily: 'Inter_500Medium' }}>{r.name}</Text>
              <Text variant="caption" color={C.faint} style={{ marginTop: 2 }}>{r.meta}</Text>
            </View>
            <Text variant="price" style={{ fontSize: 14 }}>{r.amount}</Text>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}
