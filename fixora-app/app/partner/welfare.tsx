import React from 'react';
import { View } from 'react-native';
import { color as C, space } from '@/theme/tokens';
import { Header, Screen } from '@/components/Screen';
import { Text } from '@/components/ui';
import { backToPartner } from '@/components/Partner';
import { useP } from '@/store/i18n';

const SECTIONS = [
  { h: 'Your choice', b: 'You decide when to work and which jobs to take. Saying no to a job costs you nothing.' },
  { h: 'Fair pay', b: 'You see your pay before you accept a job. Tips are all yours.' },
  { h: 'Your safety', b: 'You may leave any home where you feel unsafe. In danger, call 112 first, then tell us.' },
  { h: 'Respect', b: 'No customer may insult, threaten or harass you, or treat you differently because of your religion, caste, gender or home state. Tell us and we will look into it.' },
  { h: 'Being heard', b: 'You can write to us from the Help centre. A person reads it. If we close your account, we tell you why and you can ask us to look again.' },
  { h: 'Insurance', b: "Fixora doesn't give insurance yet. We will tell you here when that changes." },
];

export default function Welfare() {
  const p = useP();
  return (
    <Screen bg={C.surface} header={<Header title={p('Welfare policy')} onBack={backToPartner} />} contentStyle={{ padding: space.screen, gap: 20 }}>
      <Text variant="body" color={C.ink2}>{p('How Fixora treats the people who work with us.')}</Text>
      {SECTIONS.map((s) => (
        <View key={s.h}>
          <Text variant="h3" style={{ marginBottom: 5 }}>{p(s.h)}</Text>
          <Text variant="body" color={C.ink2} style={{ fontSize: 15, lineHeight: 23 }}>{p(s.b)}</Text>
        </View>
      ))}
    </Screen>
  );
}
