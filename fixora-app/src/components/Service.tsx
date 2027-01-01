import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { router, type Href } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import type { Service } from '@/data/catalog';
import { servicePhoto } from '@/data/photos';
import { useCart } from '@/store/cart';
import { inr } from '@/lib/money';

const openService = (id: string) => router.push(`/service/${id}`);

/** The service's photo, or its icon on a tint if there is no photo. Give it a size through `style`. */
export function ServicePhoto({ service, style }: { service: Service; style?: StyleProp<ViewStyle> }) {
  const photo = servicePhoto(service);
  const [failed, setFailed] = useState<string>(); // an uploaded photo that couldn't be loaded
  return (
    <View style={[{ backgroundColor: C.tint[service.tint].bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      {photo && !(service.image && failed === service.image)
        ? <Image source={photo} onError={() => setFailed(service.image)} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessible={false} />
        : <Icon name={service.icon} size={28} color={C.tint[service.tint].fg} strokeWidth={1.5} />}
    </View>
  );
}

/** Stars and time, or "New" for a service nobody has rated yet. */
export function ServiceFacts({ service, time = true }: { service: Service; time?: boolean }) {
  return (
    <Row style={{ gap: 5 }}>
      <Icon name={service.rating ? 'star' : 'sparkle'} size={12} color={service.rating ? C.warn : C.brand} filled />
      <Text variant="small" color={service.rating ? C.ink : C.brandDark} style={{ fontFamily: 'Inter_600SemiBold' }}>{service.rating ? service.rating.toFixed(1) : 'New'}</Text>
      {!!service.rating && !!service.reviews && <Text variant="small" color={C.faint}>({service.reviews.toLocaleString('en-IN')})</Text>}
      {time && <Text variant="small" color={C.muted} numberOfLines={1} style={{ flexShrink: 1 }}>· {service.durationLabel}</Text>}
    </Row>
  );
}

export function ServicePrice({ service }: { service: Service }) {
  return (
    <Row style={{ gap: 7 }}>
      <Text variant="price" style={{ fontSize: 16 }}>{inr(service.price)}</Text>
      {!!service.strike && <Text variant="small" color={C.faint} style={{ textDecorationLine: 'line-through' }}>{inr(service.strike)}</Text>}
    </Row>
  );
}

/** "Add", which turns into − 1 + once the service is in the cart. */
export function AddButton({ service }: { service: Service }) {
  const lines = useCart((s) => s.lines).filter((l) => l.id === service.id);
  const { add, setQty } = useCart.getState();
  const last = lines[lines.length - 1];
  const box = { height: 36, minWidth: 78, borderRadius: radius.md, borderWidth: 1.5, borderColor: C.brand, alignItems: 'center' as const, justifyContent: 'center' as const };

  if (!last) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Add ${service.name}`} hitSlop={6} onPress={() => add(service.id)} style={[box, { backgroundColor: C.surface }]}>
        <Text variant="smallStrong" color={C.brand}>Add</Text>
      </Pressable>
    );
  }
  const step = { width: 28, height: 34, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <Row style={[box, { backgroundColor: C.brand, justifyContent: 'space-between' }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`One less ${service.name}`} hitSlop={6} onPress={() => setQty(last, last.qty - 1)} style={step}>
        <Icon name="minus" size={14} color={C.surface} />
      </Pressable>
      <Text variant="smallStrong" color={C.surface}>{lines.reduce((n, l) => n + l.qty, 0)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`One more ${service.name}`} hitSlop={6} onPress={() => add(service.id, last.pkg ?? undefined)} style={step}>
        <Icon name="plus" size={14} color={C.surface} />
      </Pressable>
    </Row>
  );
}

/** Photo card with the Add button resting on the edge of the photo. */
export function ServiceCard({ service, width = 158 }: { service: Service; width?: number }) {
  return (
    <View style={{ width }}>
      <Pressable accessibilityRole="button" accessibilityLabel={service.name} onPress={() => openService(service.id)}>
        <ServicePhoto service={service} style={{ height: width * 0.86, borderRadius: radius.card }} />
        <Text variant="bodyStrong" numberOfLines={2} style={{ marginTop: 24, marginBottom: 4 }}>{service.name}</Text>
        <ServiceFacts service={service} />
        <View style={{ marginTop: 5 }}><ServicePrice service={service} /></View>
      </Pressable>
      <View style={{ position: 'absolute', right: 8, top: width * 0.86 - 19 }}>
        <AddButton service={service} />
      </View>
    </View>
  );
}

/** Full-width row for lists. */
export function ServiceRow({ service }: { service: Service }) {
  return (
    <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: space.screen, paddingVertical: 18, backgroundColor: C.surface, borderBottomWidth: 1, borderColor: C.hairline }}>
      <Pressable accessibilityRole="button" onPress={() => openService(service.id)} style={{ flex: 1 }}>
        <Text variant="bodyStrong" style={{ fontSize: 15 }}>{service.name}</Text>
        <View style={{ marginTop: 5 }}><ServiceFacts service={service} time={false} /></View>
        <Text variant="small" color={C.muted} style={{ marginTop: 4 }}>{service.meta}</Text>
        <View style={{ marginTop: 8 }}><ServicePrice service={service} /></View>
        <Text variant="smallStrong" color={C.brandDark} style={{ marginTop: 8 }}>View details</Text>
      </Pressable>
      <View style={{ width: 112, alignItems: 'center' }}>
        <Pressable accessible={false} onPress={() => openService(service.id)}>
          <ServicePhoto service={service} style={{ width: 112, height: 104, borderRadius: radius.card }} />
        </Pressable>
        <View style={{ marginTop: -18 }}><AddButton service={service} /></View>
      </View>
    </View>
  );
}

export function SectionTitle({ title, note, more }: { title: string; note?: string; more?: Href }) {
  return (
    <Row style={{ paddingHorizontal: space.screen, marginBottom: 14, gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text variant="h2" style={{ fontSize: 21, lineHeight: 26 }}>{title}</Text>
        {!!note && <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{note}</Text>}
      </View>
      {!!more && (
        <Pressable accessibilityRole="button" accessibilityLabel={`See all ${title}`} hitSlop={8} onPress={() => router.push(more)} style={{ borderWidth: 1, borderColor: C.borderStrong, borderRadius: radius.md, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: C.surface }}>
          <Text variant="smallStrong" color={C.brandDark}>See all</Text>
        </Pressable>
      )}
    </Row>
  );
}

/** A titled row of service cards that scrolls sideways. */
export function ServiceShelf({ title, note, more, services }: { title: string; note?: string; more?: Href; services: Service[] }) {
  if (!services.length) return null;
  return (
    <View>
      <SectionTitle title={title} note={note} more={more} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, gap: 14 }}>
        {services.map((s) => <ServiceCard key={s.id} service={s} />)}
      </ScrollView>
    </View>
  );
}
