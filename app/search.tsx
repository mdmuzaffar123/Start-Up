import React, { useState } from 'react';
import { View, Pressable, TextInput } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header, Overline } from '@/components/Screen';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { inr } from '@/lib/money';

const recent = ['Deep cleaning', 'Geyser repair', 'Sofa shampoo', 'Electrician'];
const trending = [
  { rank: '01', name: 'Bathroom deep clean', growth: '+38% bookings this month' },
  { rank: '02', name: 'Water tank cleaning', growth: '+24% bookings this month' },
  { rank: '03', name: 'Washing machine repair', growth: '+19% bookings this month' },
];

export default function Search() {
  const [q, setQ] = useState('');
  const services = useCatalog((s) => s.services);
  const results = q.trim()
    ? services.filter((s) => (s.name + s.categorySlug).toLowerCase().includes(q.toLowerCase()))
    : services.slice(0, 4);

  return (
    <Screen
      edges={['top']}
      header={
        <Row style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 16, gap: 10, borderBottomWidth: 1, borderColor: C.hairline }}>
          <Pressable accessibilityLabel="Go back" onPress={() => router.back()} hitSlop={10} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
            <Icon name="back" size={19} />
          </Pressable>
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="Search services"
            placeholderTextColor={C.faint}
            style={{ flex: 1, height: 46, borderWidth: 1.5, borderColor: C.brand, borderRadius: radius.md, paddingHorizontal: 14, fontFamily: 'Inter_400Regular', fontSize: 15, color: C.ink }}
          />
        </Row>
      }
    >
      <Overline style={{ marginTop: 18 }}>Suggestions</Overline>
      <View style={{ backgroundColor: C.surface, marginBottom: 20 }}>
        {results.map((r) => (
          <Pressable key={r.id} onPress={() => router.push(`/service/${r.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: space.screen, paddingVertical: 13, borderBottomWidth: 1, borderColor: C.hairline }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.tint[r.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={r.icon} size={20} color={C.tint[r.tint].fg} strokeWidth={1.6} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{r.name}</Text>
              <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{r.meta}</Text>
            </View>
            <Text variant="price" style={{ fontSize: 14 }}>{inr(r.price)}</Text>
          </Pressable>
        ))}
        {results.length === 0 && (
          <Text variant="small" color={C.muted} style={{ padding: space.screen }}>No match for "{q}". Try "cleaning", "AC" or "leak".</Text>
        )}
      </View>

      <Overline>Recent searches</Overline>
      <View style={{ paddingHorizontal: space.screen, flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
        {recent.map((r) => (
          <Pressable key={r} onPress={() => setQ(r)} style={{ borderWidth: 1, borderColor: C.borderStrong, backgroundColor: C.surface, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 }}>
            <Text variant="small" color={C.ink2}>{r}</Text>
          </Pressable>
        ))}
      </View>

      <Overline>Trending in Sector 62</Overline>
      <View style={{ paddingHorizontal: space.screen, gap: 9 }}>
        {trending.map((t) => (
          <Pressable key={t.rank} onPress={() => router.push('/category/cleaning')} style={{ backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: radius.card, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: '#C3CAC3', width: 18 }}>{t.rank}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{t.name}</Text>
              <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{t.growth}</Text>
            </View>
            <Icon name="chevron" size={16} color={C.hint} />
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
