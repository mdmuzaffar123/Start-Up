import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Header, Screen, goBack } from '@/components/Screen';
import { ServiceFacts, ServicePhoto } from '@/components/Service';
import { Text, Row, Button, Badge } from '@/components/ui';
import { Icon } from '@/components/Icon';
import type { Service } from '@/data/catalog';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useSaved } from '@/store/saved';
import { inr } from '@/lib/money';

export default function ServiceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const svc = useCatalog((s) => s.services.find((x) => x.id === id));
  if (svc) return <Detail svc={svc} />;
  return (
    <Screen header={<Header title="Service" />} contentStyle={{ padding: 40, gap: 18, alignItems: 'center' }}>
      <Text variant="body" center color={C.muted}>This service isn't available right now.</Text>
      <Button title="See all services" onPress={() => router.replace('/services')} />
    </Screen>
  );
}

function Detail({ svc }: { svc: Service }) {
  const packagesFor = useCatalog((s) => s.packagesFor);
  const packs = packagesFor(svc.id);
  const [pick, setPick] = useState(0);
  const add = useCart((s) => s.add);
  const saved = useSaved((s) => s.ids.includes(svc.id));
  const toggleSaved = useSaved((s) => s.toggle);

  const onAdd = () => { add(svc.id, packs[pick]?.name); router.push('/checkout'); };

  return (
    <Screen
      edges={['top']}
      footer={
        <Row style={{ gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="price">{inr(packs[pick]?.price ?? svc.price)}</Text>
            <Text variant="caption" color={C.muted}>{packs[pick]?.name ?? svc.durationLabel} · taxes extra</Text>
          </View>
          <Button title="Add to cart" onPress={onAdd} />
        </Row>
      }
    >
      <View>
        <ServicePhoto service={svc} style={{ width: '100%', height: 270 }} />
        <Pressable accessibilityLabel="Go back" onPress={goBack} style={roundBtn('left')}><Icon name="back" size={18} /></Pressable>
        <Pressable accessibilityLabel={saved ? 'Remove from saved' : 'Save for later'} onPress={() => toggleSaved(svc.id)} style={roundBtn('right')}>
          <Icon name="bookmark" size={18} color={saved ? C.brand : C.ink} filled={saved} />
        </Pressable>
      </View>

      <View style={{ backgroundColor: C.surface, padding: space.screen }}>
        <Text variant="h1" style={{ marginBottom: 8 }}>{svc.name}</Text>
        <ServiceFacts service={svc} time={false} />
        <Text variant="small" color={C.muted} style={{ marginTop: 5 }}>{svc.meta}</Text>
        <Row style={{ gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
          <Badge label="30-day guarantee" />
          <Badge label="Police verified" bg={C.warnSoft} fg="#7A5F22" />
          <Badge label="Own equipment" bg="#EAEDF6" fg="#3C4A8B" />
        </Row>
      </View>

      {packs.length > 0 && (
        <Section title="Choose a package">
          {packs.map((p, i) => (
            <Pressable key={p.name} onPress={() => setPick(i)} style={{ borderWidth: 1.5, borderColor: pick === i ? C.brand : C.border, backgroundColor: pick === i ? C.brandTint : C.surface, borderRadius: radius.card, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
              <View style={{ width: 19, height: 19, borderRadius: radius.pill, borderWidth: 2, borderColor: pick === i ? C.brand : '#C3CAC3', backgroundColor: pick === i ? C.brand : C.surface, marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{p.name}</Text>
                <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{p.desc}</Text>
              </View>
              <Text variant="price" style={{ fontSize: 15 }}>{inr(p.price)}</Text>
            </Pressable>
          ))}
        </Section>
      )}

      <Section title="What's included">
        {svc.included.map((inc) => (
          <Row key={inc} style={{ alignItems: 'flex-start', gap: 10, marginBottom: 11 }}>
            <Icon name="check" size={17} color={C.brand} filled />
            <Text variant="body" color={C.ink2} style={{ flex: 1 }}>{inc}</Text>
          </Row>
        ))}
        <View style={{ marginTop: 6, paddingTop: 14, borderTopWidth: 1, borderColor: C.hairline }}>
          <Text variant="overline" color={C.muted} style={{ marginBottom: 9 }}>Not included</Text>
          <Text variant="small" color={C.muted}>
            Spare parts and materials, unless listed above; you'll see their price before we use them. Please keep water and electricity available.
          </Text>
        </View>
      </Section>

    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: C.surface, padding: space.screen, borderBottomWidth: 8, borderColor: C.ground }}>
      <Text variant="h3" style={{ marginBottom: 12 }}>{title}</Text>
      {children}
    </View>
  );
}

function roundBtn(side: 'left' | 'right') {
  return {
    position: 'absolute' as const,
    top: 18,
    [side]: 18,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: C.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
}
