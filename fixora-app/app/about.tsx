import React from 'react';
import { Linking, useWindowDimensions, View } from 'react-native';
import { color as C, font, radius } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text } from '@/components/ui';
import { Menu } from '@/components/Menu';
import { Skyline } from '@/components/home/Skyline';
import { useT } from '@/store/i18n';
import { notify } from '@/lib/dialog';
import { VERSION } from '@/lib/version';

const STORE = 'https://play.google.com/store/apps/details?id=com.fixora.app';

export default function About() {
  const t = useT();
  const { width } = useWindowDimensions();
  return (
    <Screen header={<Header title={t('m_about')} />} contentStyle={{ paddingBottom: 0, flexGrow: 1 }}>
      <View style={{ alignItems: 'center', padding: 28 }}>
        <View style={{ width: 62, height: 62, borderRadius: radius.sheet, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.display, fontSize: 32, lineHeight: 38, color: C.surface }}>F</Text>
        </View>
        <Text style={{ fontFamily: font.display, fontSize: 25, lineHeight: 31, marginTop: 13 }}>Fixora</Text>
        <Text variant="small" color={C.muted}>{VERSION}</Text>
        <Text variant="body" center color={C.ink2} style={{ marginTop: 14 }}>
          Trusted people for every job at home, at a price you know before you book.
        </Text>
      </View>
      <Menu
        items={[
          { label: t('m_terms'), icon: 'doc', go: '/terms' },
          { label: t('m_privacy'), icon: 'lock', go: '/privacy' },
          { label: t('m_rate'), icon: 'star', go: () => { Linking.openURL(STORE).catch(() => notify("Couldn't open the store", 'Please try again later.')); } },
        ]}
      />
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: 40 }}><Skyline width={width} day /></View>
    </Screen>
  );
}
