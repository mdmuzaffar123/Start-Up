import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Button, Badge, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useSaved } from '@/store/saved';
import { inr } from '@/lib/money';

export default function ServiceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serviceById = useCatalog((s) => s.serviceById);
  const packagesFor = useCatalog((s) => s.packagesFor);
  const svc = serviceById(id ?? '') ?? serviceById('deep-2bhk')!;
  const packsFromApi = packagesFor(svc.id);
  const packs = packsFromApi.length ? packsFromApi : [{ name: svc.name, desc: svc.meta, price: svc.price }];
  const [pick, setPick] = useState(0);
  const add = useCart((s) => s.add);
  const saved = useSaved((s) => s.ids.includes(svc.id));
  const toggleSaved = useSaved((s) => s.toggle);

  const onAdd = () => { add(svc.id, packsFromApi[pick]?.name); router.push('/checkout'); };

  return (
    <Screen
      edges={['top']}
      footer={
        <Row style={{ gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="price">{inr(packs[pick].price)}</Text>
            <Text variant="caption" color={C.muted}>{packs[pick].name} · taxes extra</Text>
          </View>
          <Button title="Add to cart" onPress={onAdd} />
        </Row>
      }
    >
      <View style={{ height: 206, backgroundColor: C.tint[svc.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={svc.icon} size={120} color={C.tint[svc.tint].fg} strokeWidth={1.1} />
        <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={roundBtn('left')}><Icon name="back" size={18} /></Pressable>
        <Pressable accessibilityLabel={saved ? 'Remove from saved' : 'Save for later'} onPress={() => toggleSaved(svc.id)} style={roundBtn('right')}>
          <Icon name="bookmark" size={18} color={saved ? C.brand : C.ink} filled={saved} />
        </Pressable>
      </View>

      <View style={{ backgroundColor: C.surface, padding: space.screen }}>
        <Text variant="h1" style={{ marginBottom: 8 }}>{svc.name}</Text>
        <Row style={{ gap: 7, flexWrap: 'wrap' }}>
          <Icon name="star" size={13} color={C.warn} filled />
          <Text variant="small" style={{ fontFamily: 'Inter_600SemiBold' }}>{svc.rating.toFixed(2)}</Text>
          <Text variant="small" color={C.faint}>({svc.reviews} ratings)</Text>
          <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#C3CAC3' }} />
          <Text variant="small" color={C.muted}>{svc.durationLabel}</Text>
        </Row>
        <Row style={{ gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
          <Badge label="30-day guarantee" />
          <Badge label="Police verified" bg={C.warnSoft} fg="#7A5F22" />
          <Badge label="Own equipment" bg="#EAEDF6" fg="#3C4A8B" />
        </Row>
      </View>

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
            Exterior window faces above ground floor, wall painting and removal of construction debris. Water and electricity to be provided by you.
          </Text>
        </View>
      </Section>

      <Section title="Ratings & reviews">
        <Row style={{ gap: 18, alignItems: 'center', marginBottom: 14 }}>
          <View style={{ alignItems: 'center' }}>
            <Text variant="priceLg" style={{ fontSize: 32 }}>{svc.rating.toFixed(2)}</Text>
            <Text variant="caption" color={C.muted} style={{ marginTop: 4 }}>{svc.reviews} ratings</Text>
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            {[{ s: '5', p: '86%' }, { s: '4', p: '9%' }, { s: '3', p: '3%' }].map((b) => (
              <Row key={b.s} style={{ gap: 8 }}>
                <Text variant="caption" color={C.muted} style={{ width: 10 }}>{b.s}</Text>
                <View style={{ flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: '#EDEFEA', overflow: 'hidden' }}>
                  <View style={{ height: '100%', width: b.p as any, backgroundColor: C.brand, borderRadius: radius.pill }} />
                </View>
                <Text variant="caption" color={C.faint} style={{ width: 30, textAlign: 'right' }}>{b.p}</Text>
              </Row>
            ))}
          </View>
        </Row>
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: radius.card, padding: 14 }}>
          <Row style={{ gap: 9, marginBottom: 8 }}>
            <Avatar initials="SK" size={32} bg="#F2EDE4" fg="#7A5F22" />
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">Sneha K.</Text>
              <Text variant="caption" color={C.faint}>Sector 62 · 2 weeks ago</Text>
            </View>
            <Badge label="5.0" bg={C.success} fg={C.surface} />
          </Row>
          <Text variant="small" color={C.ink2}>
            Two-person team arrived on time, brought their own machine and finished the whole flat in 4 hours. Bathroom tiles look new.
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
