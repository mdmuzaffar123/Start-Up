import React, { useState } from 'react';
import { View, Pressable, TextInput } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { goBack, Screen, Overline } from '@/components/Screen';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ServiceFacts, ServicePhoto } from '@/components/Service';
import { popularServices } from '@/data/home';
import { useCatalog } from '@/store/catalog';
import { inr } from '@/lib/money';

const TRY = ['Sofa', 'AC', 'Tap leak', 'Facial', 'Paint', 'Cockroach', 'Fan'];

export default function Search() {
  const [q, setQ] = useState('');
  const { services, categories } = useCatalog();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const results = words.length
    ? services.filter((s) => {
        const about = [s.name, s.meta, categories.find((c) => c.slug === s.categorySlug)?.label, ...s.included].join(' ').toLowerCase();
        return words.every((w) => about.includes(w));
      })
    : services.filter((s) => popularServices.includes(s.id));

  return (
    <Screen
      bg={C.surface}
      header={
        <Row style={{ paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 14, gap: 10, borderBottomWidth: 1, borderColor: C.hairline }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} hitSlop={10} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
            <Icon name="back" size={19} />
          </Pressable>
          <TextInput
            autoFocus
            accessibilityLabel="Search services"
            value={q}
            onChangeText={setQ}
            placeholder="Search services"
            placeholderTextColor={C.faint}
            returnKeyType="search"
            style={{ flex: 1, minWidth: 0, height: 46, borderWidth: 1.5, borderColor: C.brand, borderRadius: radius.md, paddingHorizontal: 14, fontFamily: 'Inter_400Regular', fontSize: 15, color: C.ink }}
          />
        </Row>
      }
    >
      <View style={{ paddingHorizontal: space.screen, flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16, marginBottom: 20 }}>
        {TRY.map((r) => (
          <Pressable key={r} accessibilityRole="button" onPress={() => setQ(r)} style={{ borderWidth: 1, borderColor: C.borderStrong, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 }}>
            <Text variant="small" color={C.ink2}>{r}</Text>
          </Pressable>
        ))}
      </View>

      <Overline>{words.length ? 'Results' : 'Popular services'}</Overline>
      {results.map((r) => (
        <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push(`/service/${r.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: space.screen, paddingVertical: 11, borderBottomWidth: 1, borderColor: C.hairline }}>
          <ServicePhoto service={r} style={{ width: 56, height: 56, borderRadius: radius.md }} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{r.name}</Text>
            <View style={{ marginTop: 3 }}><ServiceFacts service={r} /></View>
          </View>
          <Text variant="price" style={{ fontSize: 15 }}>{inr(r.price)}</Text>
        </Pressable>
      ))}
      {results.length === 0 && (
        <View style={{ padding: space.screen }}>
          <Text variant="small" color={C.muted}>No match for "{q}". Try one word, like "cleaning", "AC" or "leak".</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/services')} style={{ marginTop: 12 }}><Text variant="smallStrong" color={C.brandDark}>See all services</Text></Pressable>
        </View>
      )}
    </Screen>
  );
}
