import React from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';

const quick = ['Work was incomplete', 'Something was damaged', 'Partner was late', 'Wrong amount charged'];
const topics = [
  { initial: 'B', label: 'Booking & reschedule', meta: 'Slots, cancellation fees', bg: C.brandSoft, fg: C.brand },
  { initial: '₹', label: 'Payments & refunds', meta: 'Failed pay, wallet, invoice', bg: '#EAEDF6', fg: '#3C4A8B' },
  { initial: 'Q', label: 'Service quality', meta: 'Re-service, guarantee', bg: '#E8F1E6', fg: '#3F6B2E' },
  { initial: 'P', label: 'Partner conduct', meta: 'Behaviour, ID check', bg: C.accentSoft, fg: C.accentInk },
  { initial: 'W', label: 'Warranty claim', meta: 'Within 30 days of a job', bg: '#F2EDE4', fg: '#7A5F22' },
  { initial: 'A', label: 'Account & privacy', meta: 'Data, login, delete', bg: '#EDEDF7', fg: '#5B4A8B' },
];
const faq = [
  'How does the 30-day service guarantee work?',
  'When is the cancellation fee charged?',
  'Who pays if something breaks during a job?',
  'How do I get a GST invoice for my company?',
];

export default function Support() {
  return (
    <Screen edges={['top']} header={<Header title="Help & support" />}>
      <Card raised style={{ margin: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 10 }}>Recent booking</Text>
        <Row style={{ gap: 12, paddingBottom: 13, marginBottom: 13, borderBottomWidth: 1, borderColor: C.hairline }}>
          <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: C.brand }}>D</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Deep cleaning — 2 BHK</Text>
            <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>FIX-2A7K41 · 31 Dec · ₹3,805</Text>
          </View>
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {quick.map((q) => (
            <View key={q} style={{ borderWidth: 1.5, borderColor: C.borderStrong, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 9 }}>
              <Text variant="small" color={C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{q}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Row style={{ gap: 10, marginHorizontal: space.lg, marginBottom: 14 }}>
        <Button title="Chat with us" left={<Icon name="chat" size={17} color={C.surface} />} style={{ flex: 1, minHeight: 48 }} />
        <Button title="Call us" kind="secondary" left={<Icon name="phone" size={17} color={C.ink} />} style={{ flex: 1, minHeight: 48 }} />
      </Row>

      <View style={{ paddingHorizontal: space.lg }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>Browse a topic</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {topics.map((t) => (
            <View key={t.label} style={{ width: '47.5%', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: radius.card, padding: 14, gap: 8 }}>
              <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: t.fg }}>{t.initial}</Text>
              </View>
              <Text variant="bodyStrong">{t.label}</Text>
              <Text variant="caption" color={C.faint}>{t.meta}</Text>
            </View>
          ))}
        </View>
      </View>

      <Card raised style={{ margin: space.lg }}>
        <Text variant="h3" style={{ marginBottom: 4 }}>Common questions</Text>
        {faq.map((q, i) => (
          <Row key={q} style={{ gap: 12, paddingVertical: 13, borderBottomWidth: i < faq.length - 1 ? 1 : 0, borderColor: C.hairline }}>
            <Text variant="small" style={{ flex: 1 }}>{q}</Text>
            <Icon name="chevron" size={16} color={C.hint} />
          </Row>
        ))}
      </Card>

      <Card style={{ marginHorizontal: space.lg, backgroundColor: C.dangerSoft, borderWidth: 1.5, borderColor: C.dangerEdge }}>
        <Row style={{ gap: 12, alignItems: 'flex-start' }}>
          <Icon name="shield" size={20} color={C.danger} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Feel unsafe during a visit?</Text>
            <Text variant="small" color="#7A2A24" style={{ marginTop: 4, marginBottom: 12 }}>
              Tap SOS to alert the Fixora safety desk and share your live location with emergency contacts.
            </Text>
            <Button title="SOS — alert safety desk" full kind="accent" style={{ backgroundColor: C.danger, minHeight: 44 }} />
          </View>
        </Row>
      </Card>
    </Screen>
  );
}
