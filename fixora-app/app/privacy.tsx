import React from 'react';
import { View } from 'react-native';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text } from '@/components/ui';

const SECTIONS = [
  { h: 'What we collect', b: 'Your name, phone number, email, service address and booking history. With your permission, device location to find professionals near you and profile photos you upload. We also count the days the app is opened, using a random number kept on your phone.' },
  { h: 'How we use it', b: 'To match you with professionals, process payments, send booking updates, provide support and improve Fixora. We do not sell your personal data.' },
  { h: 'Location', b: 'Your phone’s location is used only if you tap “Use my current location”; otherwise just the address you type is used. A professional’s live location is shared with their customer only while they are on the way.' },
  { h: 'Sharing', b: 'We share only what a professional needs to reach you — your name, address and phone for an active job. Payment details are handled by secured payment partners, and login codes are delivered by WhatsApp, an SMS service or an email service, which receive your number or email. If you continue with Google or Apple, they tell us your name and email, never your password.' },
  { h: 'Your choices', b: 'You can edit your profile, remove saved addresses, choose how we may send you offers, download a copy of your data, and delete your account from Account, then Settings. We keep booking and payment amounts without your name, because tax law asks us to.' },
  { h: 'Security', b: 'Data is encrypted in transit. Start OTPs ensure work begins only with your consent. Never share an OTP before the professional arrives.' },
];

export default function Privacy() {
  return (
    <Screen edges={['top']} header={<Header title="Privacy Policy" />}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 32 }}>
        <Text variant="small" color={C.muted} style={{ marginBottom: 18 }}>Last updated 1 January 2027</Text>
        {SECTIONS.map((s) => (
          <View key={s.h} style={{ marginBottom: 18 }}>
            <Text variant="bodyStrong" style={{ marginBottom: 6 }}>{s.h}</Text>
            <Text variant="small" color={C.ink2} style={{ lineHeight: 21 }}>{s.b}</Text>
          </View>
        ))}
        <Text variant="caption" color={C.hint}>This policy is a product placeholder for the Fixora prototype and is not legal advice.</Text>
      </View>
    </Screen>
  );
}
