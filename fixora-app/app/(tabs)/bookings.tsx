import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Avatar, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';

type Booking = {
  id: string; initial: string; name: string; when: string;
  status: string; pillFg: string; pillBg: string; amount: string;
  cta1: string; href1: string; cta2: string; href2: string;
  bg: string; fg: string;
};

const upcoming: Booking[] = [
  { id: 'FIX-2A7K41', initial: 'D', name: 'Deep cleaning — 2 BHK + 2 bathrooms', when: 'Wed, 31 Dec · 11:00 AM', status: 'On the way', pillFg: C.brandDark, pillBg: C.brandSoft, amount: '₹3,805', cta1: 'Reschedule', href1: '/checkout', cta2: 'Track', href2: '/track', bg: C.brandSoft, fg: C.brand },
  { id: 'FIX-2B1M08', initial: 'A', name: 'AC service & gas refill — 2 units', when: 'Sat, 03 Jan · 09:00 AM', status: 'Confirmed', pillFg: '#3C4A8B', pillBg: '#EAEDF6', amount: '₹1,198', cta1: 'Cancel', href1: '/support', cta2: 'View details', href2: '/confirmed', bg: '#EAEDF6', fg: '#3C4A8B' },
];

const completed: Booking[] = [
  { id: 'FIX-29X772', initial: 'S', name: 'Sofa shampoo — 5 seater', when: 'Sun, 14 Dec · 2:00 PM', status: 'Completed', pillFg: C.success, pillBg: C.successSoft, amount: '₹1,099', cta1: 'Invoice', href1: '/(tabs)/account', cta2: 'Book again', href2: '/service/sofa', bg: '#F2EDE4', fg: '#7A5F22' },
  { id: 'FIX-28J310', initial: 'T', name: 'Tap & pipe leak repair', when: 'Fri, 28 Nov · 6:30 PM', status: 'Completed', pillFg: C.success, pillBg: C.successSoft, amount: '₹429', cta1: 'Claim warranty', href1: '/support', cta2: 'Book again', href2: '/service/tap-leak', bg: '#E6EEF6', fg: '#1F5C8B' },
];

export default function Bookings() {
  const [tab, setTab] = useState(0);
  const labels = ['Upcoming 2', 'Completed 9', 'Cancelled'];
  const list = tab === 0 ? upcoming : tab === 1 ? completed : [];

  return (
    <Screen
      edges={['top']}
      header={
        <View style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 12, borderBottomWidth: 1, borderColor: C.hairline }}>
          <Text variant="h1" style={{ marginBottom: 14 }}>My bookings</Text>
          <Row style={{ gap: 22 }}>
            {labels.map((l, i) => (
              <Pressable key={l} onPress={() => setTab(i)} style={{ paddingBottom: 11, borderBottomWidth: 2.5, borderColor: tab === i ? C.brand : 'transparent' }}>
                <Text variant="bodyStrong" color={tab === i ? C.ink : C.faint}>{l}</Text>
              </Pressable>
            ))}
          </Row>
        </View>
      }
      contentStyle={{ padding: space.lg }}
    >
      {list.map((b) => (
        <Card key={b.id} raised style={{ marginBottom: 12 }}>
          <Row style={{ alignItems: 'flex-start', gap: 12, marginBottom: 13 }}>
            <Avatar initials={b.initial} size={44} bg={b.bg} fg={b.fg} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={2}>{b.name}</Text>
              <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{b.when}</Text>
            </View>
            <View style={{ backgroundColor: b.pillBg, borderRadius: radius.sm, paddingHorizontal: 9, paddingVertical: 5 }}>
              <Text variant="caption" color={b.pillFg} style={{ fontFamily: 'Inter_700Bold' }}>{b.status}</Text>
            </View>
          </Row>
          <Row style={{ justifyContent: 'space-between', paddingTop: 13, borderTopWidth: 1, borderColor: C.hairline, marginBottom: 13 }}>
            <Text variant="small" color={C.faint}>{b.id}</Text>
            <Text variant="price" style={{ fontSize: 15 }}>{b.amount}</Text>
          </Row>
          <Row style={{ gap: 9 }}>
            <Button title={b.cta1} kind="secondary" style={{ flex: 1, minHeight: 40 }} onPress={() => router.push(b.href1 as any)} />
            <Button title={b.cta2} style={{ flex: 1, minHeight: 40 }} onPress={() => router.push(b.href2 as any)} />
          </Row>
        </Card>
      ))}

      {tab === 2 && (
        <View style={{ alignItems: 'center', paddingVertical: 52, paddingHorizontal: 24 }}>
          <Icon name="calendar" size={56} color={C.hint} strokeWidth={1.5} />
          <Text variant="h3" style={{ marginTop: 14 }}>Nothing here yet</Text>
          <Text variant="small" center color={C.muted} style={{ marginTop: 6, marginBottom: 16 }}>
            Cancelled bookings will show up on this tab with their refund status.
          </Text>
          <Button title="Book a service" onPress={() => router.push('/(tabs)')} />
        </View>
      )}
    </Screen>
  );
}
