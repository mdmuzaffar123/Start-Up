import React from 'react';
import { View, Pressable } from 'react-native';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { LANGUAGES, useLang, useT } from '@/store/i18n';

export default function Language() {
  const t = useT();
  const code = useLang((s) => s.code);
  const setLang = useLang((s) => s.setLang);

  return (
    <Screen edges={['top']} header={<Header title={t('lang_title')} />}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 6 }}>
        <Text variant="small" color={C.muted}>{t('lang_sub')}</Text>
      </View>

      <View style={{ marginHorizontal: space.screen, backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden', marginBottom: 20 }}>
        {LANGUAGES.map((l, i) => {
          const active = l.code === code;
          return (
            <Pressable
              key={l.code}
              onPress={() => setLang(l.code)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: i < LANGUAGES.length - 1 ? 1 : 0, borderColor: C.hairline, backgroundColor: active ? C.brandTint : C.surface }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" color={active ? C.brandDark : C.ink}>{l.native}</Text>
                {l.native !== l.name && <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{l.name}</Text>}
              </View>
              {active && (
                <View style={{ width: 24, height: 24, borderRadius: radius.pill, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="check" size={14} color={C.surface} strokeWidth={2.6} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
