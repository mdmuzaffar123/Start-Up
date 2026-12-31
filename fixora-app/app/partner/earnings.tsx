import React from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row } from '@/components/ui';
import { jobTitle, usePartner, usePartnerRefresh } from '@/store/partner';
import { formatMoment } from '@/lib/slots';
import { inr, inrShort } from '@/lib/money';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function PartnerEarnings() {
  usePartnerRefresh();
  const { earnings: e, mine } = usePartner();
  if (!e) return <Redirect href="/partner" />;

  const max = Math.max(1, ...e.days.map((d) => d.amount));
  const done = mine
    .filter((j) => j.status === 'completed')
    .sort((a, b) => b.history.completed!.localeCompare(a.history.completed!))
    .slice(0, 20);

  return (
    <Screen
      header={<Header title="Earnings" onBack={() => (router.canGoBack() ? router.back() : router.replace('/partner'))} />}
      contentStyle={{ padding: space.lg, gap: 12 }}
    >
      <Card style={{ backgroundColor: C.dark }}>
        <Text variant="small" color={C.onDarkFaint}>Earned this week</Text>
        <Text variant="priceLg" color={C.surface} style={{ fontSize: 32, marginTop: 4 }}>{inr(e.week)}</Text>
        <Text variant="caption" color={C.brandMint} style={{ marginTop: 4 }}>{e.weekJobs} job{e.weekJobs === 1 ? '' : 's'} · {inr(e.today)} today</Text>
      </Card>

      <Card raised>
        <Text variant="h3" style={{ marginBottom: 16 }}>This week</Text>
        <Row style={{ alignItems: 'flex-end', gap: 7, height: 116 }}>
          {e.days.map((d, i) => (
            <View key={d.date} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 7, height: '100%' }}>
              <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 9.5, color: C.muted }}>{inrShort(d.amount)}</Text>
              <View style={{ width: '100%', height: Math.max(4, Math.round((d.amount / max) * 78)), backgroundColor: d.amount ? C.brand : C.border, borderTopLeftRadius: 5, borderTopRightRadius: 5 }} />
              <Text variant="caption" color={C.muted}>{DAYS[i]}</Text>
            </View>
          ))}
        </Row>
      </Card>

      <Card raised>
        <Text variant="h3" style={{ marginBottom: 12 }}>Settling up with Fixora</Text>
        <Line label={`Your earnings (${e.jobsDone} job${e.jobsDone === 1 ? '' : 's'})`} value={inr(e.allTime)} />
        <Line label="Collected from customers" value={inr(e.collected)} />
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.border, borderStyle: 'dashed', paddingTop: 12 }}>
          <Text variant="bodyStrong">{e.owedToFixora >= 0 ? 'You owe Fixora' : 'Fixora owes you'}</Text>
          <Text variant="price">{inr(Math.abs(e.owedToFixora))}</Text>
        </Row>
      </Card>

      <Card raised>
        <Text variant="h3" style={{ marginBottom: 6 }}>Recent jobs</Text>
        {done.length === 0 && <Text variant="small" color={C.muted}>Jobs you finish will show up here.</Text>}
        {done.map((j) => (
          <Row key={j.code} style={{ gap: 12, paddingVertical: 11, borderTopWidth: 1, borderColor: C.hairline }}>
            <View style={{ flex: 1 }}>
              <Text variant="small" style={{ fontFamily: 'Inter_500Medium' }}>{jobTitle(j.items)}</Text>
              <Text variant="caption" color={C.faint} style={{ marginTop: 2 }}>
                {formatMoment(j.history.completed!)}{j.rating ? ` · ${j.rating}★` : ''}
              </Text>
            </View>
            <Text variant="price" style={{ fontSize: 14 }}>{inr(j.payout + j.tip)}</Text>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
      <Text variant="small" color={C.ink2}>{label}</Text>
      <Text variant="small" color={C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{value}</Text>
    </Row>
  );
}
