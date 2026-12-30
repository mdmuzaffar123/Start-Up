import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';

const plans = [
  { name: '3 months', price: '₹179', note: '₹60 / month', mint: false },
  { name: '12 months', price: '₹499', note: 'Save 30% · ₹42 / month', mint: true },
];

const benefits = [
  { title: 'No visit fee, ever', desc: 'The ₹49 convenience fee is waived on every booking, including inspections.' },
  { title: '10% off all services', desc: 'Applies on top of running offers, capped at ₹400 per booking.' },
  { title: 'Priority 2-hour slots', desc: 'Same-day slots held for members until 2 hours before start time.' },
  { title: '60-day guarantee', desc: 'Double the standard 30-day re-service window on every job.' },
  { title: 'Dedicated support line', desc: 'A human answers in under 60 seconds, 8 AM to 10 PM.' },
];

const savings = [
  { label: 'Visit fees waived', amt: '₹539', w: '42%', c: C.brand },
  { label: '10% discounts', amt: '₹1,020', w: '78%', c: C.accent },
  { label: 'Member-only offers', amt: '₹180', w: '18%', c: C.brandMint },
];

export default function Plus() {
  const [plan, setPlan] = useState(1);
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.dark }}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: space.screen, paddingTop: 10, paddingBottom: 26 }}>
          <Row style={{ gap: 9, marginBottom: 14 }}>
            <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="star" size={16} color={C.surface} filled />
            </View>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 17, color: C.surface }}>Fixora Plus</Text>
          </Row>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 31, lineHeight: 34, color: C.surface, letterSpacing: -0.8 }}>
            Pay once.{'\n'}Save on every fix.
          </Text>
          <Text variant="body" color={C.onDark} style={{ marginTop: 10 }}>
            Members book 3.4× more often and save ₹2,100 a year on average across cleaning, AC and repairs.
          </Text>
        </View>

        <View style={{ paddingHorizontal: space.screen }}>
          <Row style={{ gap: 10, marginBottom: 18 }}>
            {plans.map((p, i) => (
              <Pressable key={p.name} onPress={() => setPlan(i)} style={{ flex: 1, borderWidth: 1.5, borderColor: plan === i ? C.accent : C.dark3, backgroundColor: plan === i ? '#241C17' : C.dark2, borderRadius: radius.card, padding: 14 }}>
                <Text variant="small" color={C.onDark}>{p.name}</Text>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 21, color: C.surface, marginTop: 4 }}>{p.price}</Text>
                <Text variant="caption" color={p.mint ? C.brandMint : C.onDark} style={{ marginTop: 3 }}>{p.note}</Text>
              </Pressable>
            ))}
          </Row>

          <View style={{ backgroundColor: C.dark2, borderRadius: radius.sheet, padding: 18, marginBottom: 18 }}>
            <Text variant="h3" color={C.surface} style={{ marginBottom: 16 }}>What you get</Text>
            {benefits.map((b) => (
              <Row key={b.title} style={{ alignItems: 'flex-start', gap: 12, marginBottom: 15 }}>
                <Icon name="check" size={19} color={C.brand} filled />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" color={C.surface}>{b.title}</Text>
                  <Text variant="small" color="#A7AFA7" style={{ marginTop: 3 }}>{b.desc}</Text>
                </View>
              </Row>
            ))}
          </View>

          <View style={{ backgroundColor: C.dark2, borderRadius: radius.sheet, padding: 18, marginBottom: 18 }}>
            <Text variant="h3" color={C.surface}>Your savings last year</Text>
            <Text variant="small" color="#A7AFA7" style={{ marginBottom: 14 }}>Based on your 11 bookings in 2026</Text>
            {savings.map((s) => (
              <Row key={s.label} style={{ gap: 11, marginBottom: 11 }}>
                <Text variant="small" color={C.onDark} style={{ width: 104 }}>{s.label}</Text>
                <View style={{ flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: C.dark3, overflow: 'hidden' }}>
                  <View style={{ height: '100%', width: s.w as any, backgroundColor: s.c, borderRadius: radius.pill }} />
                </View>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13, color: C.surface, width: 52, textAlign: 'right' }}>{s.amt}</Text>
              </Row>
            ))}
            <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.dark3, borderStyle: 'dashed', marginTop: 10, paddingTop: 13 }}>
              <Text variant="bodyStrong" color={C.surface}>Net saving after fee</Text>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: C.brandMint }}>₹1,240</Text>
            </Row>
          </View>
        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      <View style={{ backgroundColor: C.dark2, borderTopWidth: 1, borderColor: C.dark3, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 14) }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: C.surface }}>{plans[plan].price} / {plans[plan].name}</Text>
          <Text variant="caption" color="#A7AFA7">Cancel any time · auto-renew off by default</Text>
        </View>
        <Button title="Join Plus" kind="accent" onPress={() => router.push('/checkout')} />
      </View>
    </SafeAreaView>
  );
}
