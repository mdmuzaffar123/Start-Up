import React from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { useCart, computeBill } from '@/store/cart';
import { useIsPlus } from '@/store/account';
import { inr } from '@/lib/money';

export default function Category() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const categories = useCatalog((s) => s.categories);
  const services = useCatalog((s) => s.services);
  const cat = categories.find((c) => c.slug === slug) ?? categories[0];
  const inCat = services.filter((s) => s.categorySlug === cat.slug);
  const list = inCat.length ? inCat : services.filter((s) => s.categorySlug === 'cleaning');
  const { lines, coupon, add } = useCart();
  const isPlus = useIsPlus();
  const bill = computeBill(lines, coupon, isPlus);

  return (
    <Screen
      edges={['top']}
      header={<Header title={cat.label} right={<Pressable onPress={() => router.push('/search')} hitSlop={10}><Icon name="search" size={19} /></Pressable>} />}
      footer={
        bill.count > 0 ? (
          <Pressable onPress={() => router.push('/checkout')} style={{ backgroundColor: C.brandDark, borderRadius: radius.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text variant="small" color={C.brandMint}>{bill.count} service{bill.count > 1 ? 's' : ''} added</Text>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 17, color: C.surface, marginTop: 1 }}>{inr(bill.total)}</Text>
            </View>
            <Row style={{ gap: 7 }}>
              <Text variant="bodyStrong" color={C.surface}>View cart</Text>
              <Icon name="chevron" size={16} color={C.surface} />
            </Row>
          </Pressable>
        ) : undefined
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, paddingVertical: 14, gap: 8 }}>
        {['All 14', 'Full home', 'Bathroom', 'Sofa & carpet', 'Kitchen'].map((p, i) => (
          <View key={p} style={{ borderWidth: 1, borderColor: i === 0 ? C.brandDark : C.borderStrong, backgroundColor: i === 0 ? C.brandDark : C.surface, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 }}>
            <Text variant="small" color={i === 0 ? C.surface : C.ink2} style={{ fontFamily: i === 0 ? 'Inter_600SemiBold' : 'Inter_500Medium' }}>{p}</Text>
          </View>
        ))}
      </ScrollView>

      {list.map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', gap: 13, paddingHorizontal: space.screen, paddingVertical: 16, backgroundColor: C.surface, borderBottomWidth: 1, borderColor: C.hairline }}>
          <View style={{ width: 62, height: 62, borderRadius: radius.card, backgroundColor: C.tint[s.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={s.icon} size={28} color={C.tint[s.tint].fg} strokeWidth={1.5} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{s.name}</Text>
            <Row style={{ gap: 5, marginTop: 4 }}>
              <Icon name="star" size={11} color={C.warn} filled />
              <Text variant="small" style={{ fontFamily: 'Inter_600SemiBold' }}>{s.rating.toFixed(2)}</Text>
              <Text variant="small" color={C.faint}>({s.reviews})</Text>
            </Row>
            <Text variant="small" color={C.muted} style={{ marginTop: 4 }}>{s.meta}</Text>
            <Row style={{ gap: 8, marginTop: 8 }}>
              <Text variant="price" style={{ fontSize: 16 }}>{inr(s.price)}</Text>
              {!!s.strike && <Text variant="small" color={C.faint} style={{ textDecorationLine: 'line-through' }}>{inr(s.strike)}</Text>}
            </Row>
            <Pressable onPress={() => router.push(`/service/${s.id}`)}><Text variant="smallStrong" color={C.brandDark} style={{ marginTop: 8 }}>View details</Text></Pressable>
          </View>
          <Pressable onPress={() => add(s.id)} style={{ borderWidth: 1.5, borderColor: C.brand, borderRadius: 9, height: 34, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' }}>
            <Text variant="smallStrong" color={C.brand}>Add</Text>
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}
