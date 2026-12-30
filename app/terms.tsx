import React from 'react';
import { View } from 'react-native';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text } from '@/components/ui';

const SECTIONS = [
  { h: '1. Using Fixora', b: 'Fixora connects you with independent, background-verified service professionals. By booking, you agree to provide safe access to your premises and accurate job details.' },
  { h: '2. Bookings & pricing', b: 'Prices shown are indicative and may change after an on-site inspection. Final charges, including a visit fee where applicable and 18% GST, are confirmed before work begins.' },
  { h: '3. Payments', b: 'You may pay by UPI, card, Fixora wallet or cash after service. Wallet balances and cashback are non-transferable and have no cash value except as refunds to your original method.' },
  { h: '4. Cancellations', b: 'Free reschedule or cancellation is available until the cut-off shown on your booking. Late cancellations may attract a fee to compensate the assigned professional.' },
  { h: '5. Service guarantee', b: 'Eligible services carry a 30-day re-service guarantee. Report issues from Help & support within the window and we will arrange a free revisit.' },
  { h: '6. Conduct & safety', b: 'Harassment of professionals is not tolerated. Share the start OTP only once the professional arrives, and never before.' },
  { h: '7. Liability', b: 'Fixora facilitates services but is not the direct provider. Our liability for any claim is limited to the value of the booking, to the extent permitted by law.' },
];

export default function Terms() {
  return (
    <Screen edges={['top']} header={<Header title="Terms of Service" />}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 32 }}>
        <Text variant="small" color={C.muted} style={{ marginBottom: 18 }}>Last updated 31 December 2026</Text>
        {SECTIONS.map((s) => (
          <View key={s.h} style={{ marginBottom: 18 }}>
            <Text variant="bodyStrong" style={{ marginBottom: 6 }}>{s.h}</Text>
            <Text variant="small" color={C.ink2} style={{ lineHeight: 21 }}>{s.b}</Text>
          </View>
        ))}
        <Text variant="caption" color={C.hint}>These terms are a product placeholder for the Fixora prototype and are not legal advice.</Text>
      </View>
    </Screen>
  );
}
