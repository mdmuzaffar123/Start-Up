import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text } from '@/components/ui';
import { useCatalog } from '@/store/catalog';
import type { Rules } from '@/data/rules';

const forCustomers = (r: Rules) => [
  { h: '1. Using Fixora', b: 'Fixora connects you with independent, background-verified service professionals. By booking, you agree to provide safe access to your premises and accurate job details.' },
  { h: '2. Bookings & pricing', b: `Prices shown are indicative and may change after an on-site inspection. Final charges, including a visit fee where applicable${r.gstPercent ? ` and ${r.gstPercent}% GST` : ''}, are confirmed before work begins.` },
  { h: '3. Payments', b: 'You may pay by UPI, card, Fixora wallet or cash after service. Wallet money can be spent on Fixora but cannot be transferred or withdrawn. Refunds go back the way you paid.' },
  { h: '4. Cancellations', b: 'You can reschedule or cancel for free until your professional sets off.' },
  { h: '5. Service guarantee', b: 'Eligible services carry a 30-day re-service guarantee. Report issues from Help & support within the window and we will arrange a free revisit.' },
  { h: '6. Conduct & safety', b: 'Harassment of professionals is not tolerated. Share the start OTP only once the professional arrives, and never before.' },
  { h: '7. Liability', b: 'Fixora facilitates services but is not the direct provider. Our liability for any claim is limited to the value of the booking, to the extent permitted by law.' },
];

const forProfessionals = (r: Rules) => [
  { h: '1. Joining', b: 'Give your real name, experience and work area. We check your ID and background before your first job, and may refuse or close an account if the details are wrong.' },
  { h: '2. Your work', b: 'You work for yourself and choose when to go online and which jobs to take. Once you accept a job, arrive on time. If you can’t make it, give the job back in the app early so someone else can go.' },
  { h: '3. What you earn', b: `The app shows your pay before you accept. Fixora keeps ${r.platformFeePercent}% of the service price. Customers’ tips are all yours.` },
  { h: '4. Collecting money', b: 'If the customer pays you by hand, mark it in the app. Fixora’s share of that money is owed to Fixora. Never ask for more than the price in the app.' },
  { h: '5. At the customer’s home', b: 'Start only with the customer’s 4-digit start code. Be polite, work safely and leave the place clean. Harassment, theft or working drunk ends your account at once.' },
  { h: '6. Customer details', b: 'Use the customer’s name, number and address only for that job. Don’t save them, share them or use them to offer work outside Fixora.' },
  { h: '7. Your location and data', b: 'While you are online the app sends your location to find nearby jobs. A customer sees it only while you are on the way to them. We keep only the last 4 digits of your Aadhaar.' },
  { h: '8. Free repeat visits', b: 'If the same problem comes back within 30 days, you may be asked to return and put it right.' },
];

export default function Terms() {
  const professionals = useLocalSearchParams<{ for?: string }>().for === 'professionals';
  const rules = useCatalog((s) => s.rules);
  return (
    <Screen edges={['top']} header={<Header title={professionals ? 'Terms for professionals' : 'Terms of Service'} />}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 32 }}>
        <Text variant="small" color={C.muted} style={{ marginBottom: 18 }}>Last updated 31 December 2026</Text>
        {(professionals ? forProfessionals(rules) : forCustomers(rules)).map((s) => (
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
