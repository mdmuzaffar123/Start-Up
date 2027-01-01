import React, { useCallback, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Avatar, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { InvoiceButton } from '@/components/InvoiceButton';
import { isLoggedIn, useAuth } from '@/store/auth';
import { bookingTitle, groupBookings, isChangeable, useBooking } from '@/store/booking';
import type { Booking, BookingStatus } from '@/lib/bookings';
import { confirmAction, notify } from '@/lib/dialog';
import { formatSlot } from '@/lib/slots';
import { inr } from '@/lib/money';

const PILL: Record<BookingStatus, { label: string; fg: string; bg: string }> = {
  confirmed: { label: 'Confirmed', fg: '#3C4A8B', bg: '#EAEDF6' },
  assigned: { label: 'Assigned', fg: '#3C4A8B', bg: '#EAEDF6' },
  on_the_way: { label: 'On the way', fg: C.brandDark, bg: C.brandSoft },
  in_progress: { label: 'In progress', fg: C.brandDark, bg: C.brandSoft },
  completed: { label: 'Completed', fg: C.success, bg: C.successSoft },
  cancelled: { label: 'Cancelled', fg: C.danger, bg: C.dangerSoft },
};

const EMPTY = [
  'Services you book will show up here.',
  'Finished jobs and their invoices will show up here.',
  'Cancelled bookings will show up here.',
];

function cancel(b: Booking) {
  confirmAction('Cancel this booking?', `${bookingTitle(b)}\n${formatSlot(b)}`, 'Cancel booking', () => {
    useBooking.getState().cancel(b.code).catch((e) => notify("Couldn't cancel", e.message));
  });
}

export default function Bookings() {
  const [tab, setTab] = useState(0);
  const { bookings, error, refresh } = useBooking();
  useAuth((s) => s.token); // re-render on login and logout
  const loggedIn = isLoggedIn();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const { upcoming, completed, cancelled } = groupBookings(bookings ?? []);
  const groups = [upcoming, completed, cancelled];
  const list = groups[tab];
  const labels = ['Upcoming', 'Completed', 'Cancelled'].map((l, i) => (groups[i].length ? `${l} ${groups[i].length}` : l));

  return (
    <Screen
      edges={['top']}
      header={
        <View style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 12, borderBottomWidth: 1, borderColor: C.hairline }}>
          <Text variant="h1" style={{ marginBottom: 14 }}>My bookings</Text>
          <Row style={{ gap: 22 }}>
            {labels.map((l, i) => (
              <Pressable key={i} onPress={() => setTab(i)} style={{ paddingBottom: 11, borderBottomWidth: 2.5, borderColor: tab === i ? C.brand : 'transparent' }}>
                <Text variant="bodyStrong" color={tab === i ? C.ink : C.faint}>{l}</Text>
              </Pressable>
            ))}
          </Row>
        </View>
      }
      contentStyle={{ padding: space.lg, paddingBottom: 110 }}
    >
      {loggedIn && !!error && (
        <Row style={{ gap: 12, backgroundColor: C.warnSoft, borderRadius: radius.card, padding: 13, marginBottom: 12 }}>
          <Text variant="small" color={C.warnInk} style={{ flex: 1 }}>{error}</Text>
          <Pressable onPress={refresh} hitSlop={8}><Text variant="smallStrong" color={C.warnInk}>Retry</Text></Pressable>
        </Row>
      )}

      {list.map((b) => <BookingCard key={b.code} b={b} />)}

      {!loggedIn ? (
        <Empty title="Log in to see your bookings" text="Your bookings are saved to your account." action="Log in" onPress={() => router.push('/login')} />
      ) : list.length === 0 && bookings ? (
        <Empty title="Nothing here yet" text={EMPTY[tab]} action="Book a service" onPress={() => router.push('/(tabs)')} />
      ) : !bookings && !error ? (
        <Text variant="small" center color={C.muted} style={{ paddingVertical: 52 }}>Loading your bookings…</Text>
      ) : null}
    </Screen>
  );
}

function BookingCard({ b }: { b: Booking }) {
  const pill = PILL[b.status];
  const track = () => router.push({ pathname: '/track', params: { code: b.code } });
  const btn = { flex: 1, minHeight: 40 };
  return (
    <Card raised style={{ marginBottom: 12 }}>
      <Row style={{ alignItems: 'flex-start', gap: 12, marginBottom: 13 }}>
        <Avatar initials={b.items[0].name[0]} size={44} bg={pill.bg} fg={pill.fg} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={2}>{bookingTitle(b)}</Text>
          <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{formatSlot(b)}</Text>
        </View>
        <View style={{ backgroundColor: pill.bg, borderRadius: radius.sm, paddingHorizontal: 9, paddingVertical: 5 }}>
          <Text variant="caption" color={pill.fg} style={{ fontFamily: 'Inter_700Bold' }}>{pill.label}</Text>
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between', paddingTop: 13, borderTopWidth: 1, borderColor: C.hairline, marginBottom: 13 }}>
        <Text variant="small" color={C.faint}>{b.code}</Text>
        <Text variant="price" style={{ fontSize: 15 }}>{inr(b.total)}</Text>
      </Row>
      <Row style={{ gap: 9 }}>
        {isChangeable(b) && (
          <Button title="Reschedule" kind="secondary" style={btn} onPress={() => router.push({ pathname: '/reschedule', params: { code: b.code } })} />
        )}
        {b.status === 'completed' && (b.rating ? (
          <InvoiceButton booking={b} title="Invoice" style={btn} />
        ) : (
          <Button title="Rate & invoice" kind="secondary" style={btn} onPress={() => router.push({ pathname: '/rate', params: { code: b.code } })} />
        ))}
        {b.status === 'completed' || b.status === 'cancelled' ? (
          <Button title="Book again" style={btn} onPress={() => router.push(`/service/${b.items[0].serviceId}`)} />
        ) : (
          <Button title="Track" style={btn} onPress={track} />
        )}
      </Row>
      {isChangeable(b) && (
        <Pressable onPress={() => cancel(b)} hitSlop={6} style={{ alignSelf: 'center', marginTop: 13 }}>
          <Text variant="smallStrong" color={C.danger}>Cancel booking</Text>
        </Pressable>
      )}
    </Card>
  );
}

function Empty({ title, text, action, onPress }: { title: string; text: string; action: string; onPress: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 52, paddingHorizontal: 24 }}>
      <Icon name="calendar" size={56} color={C.hint} strokeWidth={1.5} />
      <Text variant="h3" style={{ marginTop: 14 }}>{title}</Text>
      <Text variant="small" center color={C.muted} style={{ marginTop: 6, marginBottom: 16 }}>{text}</Text>
      <Button title={action} onPress={onPress} />
    </View>
  );
}
