import React from 'react';
import { View, Pressable, Image } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ServiceRow } from '@/components/Service';
import type { Category } from '@/data/catalog';
import { servicePhoto } from '@/data/photos';
import { useCatalog } from '@/store/catalog';
import { useCart, computeBill } from '@/store/cart';
import { useIsPlus } from '@/store/account';
import { inr } from '@/lib/money';

export default function CategoryPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const categories = useCatalog((s) => s.categories);
  const cat = categories.find((c) => c.slug === slug);
  if (cat) return <Services cat={cat} />;
  return (
    <Screen header={<Header title="Service" />} contentStyle={{ padding: 40, gap: 18, alignItems: 'center' }}>
      <Text variant="body" center color={C.muted}>This service isn't available right now.</Text>
      <Button title="See all services" onPress={() => router.replace('/services')} />
    </Screen>
  );
}

function Services({ cat }: { cat: Category }) {
  const services = useCatalog((s) => s.services);
  const list = services.filter((s) => s.categorySlug === cat.slug);
  const photo = cat.image ? { uri: cat.image } : list[0] && servicePhoto(list[0]);
  const { lines, coupon } = useCart();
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
      {!!photo && <Image source={photo} style={{ width: '100%', height: 170 }} resizeMode="cover" accessible={false} />}
      {list.map((s) => <ServiceRow key={s.id} service={s} />)}
      {list.length === 0 && <Text variant="body" center color={C.muted} style={{ padding: 40 }}>No services here yet. Please check back soon.</Text>}
    </Screen>
  );
}
