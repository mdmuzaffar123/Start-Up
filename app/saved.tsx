import React from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { useSaved } from '@/store/saved';
import { useT } from '@/store/i18n';
import { inr } from '@/lib/money';

export default function Saved() {
  const t = useT();
  const ids = useSaved((s) => s.ids);
  const remove = useSaved((s) => s.remove);
  const serviceById = useCatalog((s) => s.serviceById);
  const items = ids.map((id) => serviceById(id)).filter(Boolean) as NonNullable<ReturnType<typeof serviceById>>[];

  return (
    <Screen edges={['top']} header={<Header title={t('saved_title')} />}>
      {items.length === 0 ? (
        <View style={{ alignItems: 'center', paddingHorizontal: space.xxl, paddingTop: 70 }}>
          <View style={{ width: 72, height: 72, borderRadius: radius.pill, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
            <Icon name="bookmark" size={32} color={C.brandDark} />
          </View>
          <Text variant="h2" center>{t('saved_empty')}</Text>
          <Text variant="small" center color={C.muted} style={{ marginTop: 8 }}>{t('saved_empty_sub')}</Text>
          <Button title={t('saved_browse')} style={{ marginTop: 20 }} onPress={() => router.push('/search')} />
        </View>
      ) : (
        <View style={{ paddingHorizontal: space.screen, paddingTop: 16, gap: 10 }}>
          {items.map((s) => (
            <Card key={s.id} pad={0} style={{ overflow: 'hidden' }}>
              <Pressable onPress={() => router.push(`/service/${s.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 }}>
                <View style={{ width: 52, height: 52, borderRadius: radius.md, backgroundColor: C.tint[s.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={s.icon} size={24} color={C.tint[s.tint].fg} strokeWidth={1.5} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{s.name}</Text>
                  <Row style={{ gap: 5, marginTop: 4 }}>
                    <Icon name="star" size={12} color={C.warn} filled />
                    <Text variant="small" style={{ fontFamily: 'Inter_600SemiBold' }}>{s.rating.toFixed(2)}</Text>
                    <Text variant="small" color={C.faint}>· {s.durationLabel}</Text>
                  </Row>
                  <Text variant="price" style={{ marginTop: 5 }}>{inr(s.price)}</Text>
                </View>
                <Pressable accessibilityLabel="Remove" hitSlop={8} onPress={() => remove(s.id)} style={{ padding: 6 }}>
                  <Icon name="bookmark" size={22} color={C.brand} filled />
                </Pressable>
              </Pressable>
              <Pressable onPress={() => router.push(`/service/${s.id}`)} style={{ borderTopWidth: 1, borderColor: C.hairline, paddingVertical: 12, alignItems: 'center' }}>
                <Text variant="smallStrong" color={C.brandDark}>{t('book_now')}</Text>
              </Pressable>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
