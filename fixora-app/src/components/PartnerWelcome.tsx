import React from 'react';
import { View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { color as C, radius } from '@/theme/tokens';
import { Text, Button, Row } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { goBack } from '@/components/Screen';
import { LangSwitch } from '@/components/Partner';
import { useP } from '@/store/i18n';

const POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'pin', title: 'Jobs near you', text: 'Go online when you want to work.' },
  { icon: 'rupee', title: 'Know your pay first', text: 'See what you earn before you accept a job.' },
  { icon: 'shield', title: 'A verified profile', text: 'Our team checks every professional once.' },
];

/** What a professional sees before logging in: log in, or register for the first time. */
export function PartnerWelcome() {
  const p = useP();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.dark }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, paddingHorizontal: 28, paddingTop: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10} onPress={goBack} style={{ width: 44, height: 44, marginLeft: -12, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" color={C.surface} />
          </Pressable>
          <LangSwitch dark />
        </Row>
        <View style={{ flex: 1, justifyContent: 'center', gap: 26, paddingBottom: 16 }}>
          <View>
            <Text variant="overline" color={C.accent}>{p('Fixora for professionals')}</Text>
            <Text variant="hero" color={C.surface} style={{ marginTop: 10 }}>{p('Your skill.')}{'\n'}{p('Steady work.')}</Text>
          </View>
          {POINTS.map((point) => (
            <Row key={point.title} style={{ gap: 14 }}>
              <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: C.dark3, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={point.icon} size={20} color={C.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" color={C.surface}>{p(point.title)}</Text>
                <Text variant="small" color={C.onDark} style={{ marginTop: 2 }}>{p(point.text)}</Text>
              </View>
            </Row>
          ))}
        </View>
      </View>

      <View style={{ backgroundColor: C.ground, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 28, paddingTop: 26, paddingBottom: 20 }}>
        <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 9 }}>{p('Already registered?')}</Text>
        <Button title={p('Log in')} kind="accent" full onPress={() => router.push({ pathname: '/login', params: { next: 'partner' } })} />
        <Row style={{ gap: 12, marginVertical: 18 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: C.border }} />
          <Text variant="small" color={C.muted}>{p('New to Fixora?')}</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: C.border }} />
        </Row>
        <Button title={p('Register as a professional')} kind="secondary" full right={<Icon name="chevron" size={16} color={C.ink} />} onPress={() => router.push({ pathname: '/login', params: { next: 'partner', joining: '1' } })} />
        <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'center', padding: 10, marginTop: 8 }}>
          <Text variant="smallStrong" color={C.brandDark}>{p('Go to the customer app')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
