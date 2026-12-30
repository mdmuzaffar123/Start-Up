import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header, Overline } from '@/components/Screen';
import { Text, Row } from '@/components/ui';

type Note = { initial: string; title: string; body: string; time: string; href: string; unread?: boolean; bg: string; fg: string };

const today: Note[] = [
  { initial: 'R', title: 'Rohit is on the way', body: 'Arriving in about 12 minutes. Share the start OTP 7314 only when he reaches you.', time: '10:58 AM', href: '/track', unread: true, bg: C.brandSoft, fg: C.brand },
  { initial: 'B', title: 'Booking confirmed — FIX-2A7K41', body: 'Deep cleaning 2 BHK on Wed, 31 Dec at 11:00 AM. Free reschedule until 9:00 AM.', time: '10:42 AM', href: '/confirmed', unread: true, bg: '#EAEDF6', fg: '#3C4A8B' },
  { initial: '%', title: '₹150 referral credit added', body: 'Priya S. completed her first booking with your code AARAV150.', time: '8:14 AM', href: '/wallet', bg: C.accentSoft, fg: C.accentInk },
];

const earlier: Note[] = [
  { initial: 'A', title: 'Time for your AC service', body: 'It has been 6 months since your last AC service. Slots from ₹599 this week.', time: 'Sun, 28 Dec', href: '/service/ac-service', bg: '#EAEDF6', fg: '#3C4A8B' },
  { initial: '₹', title: 'Refund of ₹899 processed', body: 'Pest control booking was cancelled. Credited to your Fixora wallet.', time: 'Fri, 19 Dec', href: '/wallet', bg: C.successSoft, fg: C.success },
  { initial: 'P', title: 'Rate your sofa shampoo visit', body: 'Your feedback decides which professionals keep getting jobs in Sector 62.', time: 'Sun, 14 Dec', href: '/rate', bg: '#F2EDE4', fg: '#7A5F22' },
];

const prefLabels = [
  { label: 'Booking updates', meta: 'Assignment, arrival, completion · push + SMS' },
  { label: 'Payment & refunds', meta: 'Receipts, failed payments, wallet credits' },
  { label: 'Offers and new services', meta: 'At most 2 a week' },
  { label: 'Service reminders', meta: 'AC service every 6 months, pest control yearly' },
];

export default function Notifications() {
  const [prefs, setPrefs] = useState([true, true, false, true]);

  return (
    <Screen
      edges={['top']}
      header={<Header title="Notifications" right={<Text variant="smallStrong" color={C.brandDark}>Mark all read</Text>} />}
    >
      <Overline style={{ marginTop: 16 }}>Today</Overline>
      <View style={{ backgroundColor: C.surface, marginBottom: 16 }}>
        {today.map((n, i) => <NoteRow key={i} n={n} />)}
      </View>

      <Overline>Earlier this week</Overline>
      <View style={{ backgroundColor: C.surface, marginBottom: 16 }}>
        {earlier.map((n, i) => <NoteRow key={i} n={n} />)}
      </View>

      <Overline>What you get notified about</Overline>
      <View style={{ backgroundColor: C.surface }}>
        {prefLabels.map((p, i) => (
          <Row key={p.label} style={{ gap: 12, paddingHorizontal: space.screen, paddingVertical: 14, borderBottomWidth: i < prefLabels.length - 1 ? 1 : 0, borderColor: C.hairline }}>
            <View style={{ flex: 1 }}>
              <Text variant="small" style={{ fontFamily: 'Inter_500Medium' }}>{p.label}</Text>
              <Text variant="caption" color={C.faint} style={{ marginTop: 2 }}>{p.meta}</Text>
            </View>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: prefs[i] }}
              accessibilityLabel={p.label}
              onPress={() => setPrefs((pr) => pr.map((v, idx) => (idx === i ? !v : v)))}
              style={{ width: 46, height: 27, borderRadius: radius.pill, backgroundColor: prefs[i] ? C.brand : '#D3D8D2', justifyContent: 'center' }}
            >
              <View style={{ width: 21, height: 21, borderRadius: radius.pill, backgroundColor: C.surface, marginLeft: prefs[i] ? 22 : 3 }} />
            </Pressable>
          </Row>
        ))}
      </View>
    </Screen>
  );
}

function NoteRow({ n }: { n: Note }) {
  return (
    <Pressable onPress={() => router.push(n.href as any)} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: space.screen, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.hairline, backgroundColor: n.unread ? C.brandTint : C.surface }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.md, backgroundColor: n.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: n.fg }}>{n.initial}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{n.title}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{n.body}</Text>
        <Text variant="caption" color={C.hint} style={{ marginTop: 5 }}>{n.time}</Text>
      </View>
      {n.unread && <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: C.accent, marginTop: 5 }} />}
    </Pressable>
  );
}
