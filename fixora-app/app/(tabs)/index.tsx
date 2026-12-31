import React from 'react';
import { View, Pressable, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Card, Row, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { offers, trustPoints } from '@/data/offers';
import { useProfile } from '@/store/profile';
import { useDefaultAddress } from '@/store/addresses';
import { useBooking } from '@/store/booking';
import { useAccount, useAccountRefresh } from '@/store/account';
import { useT } from '@/store/i18n';
import { inr } from '@/lib/money';

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? 'greeting_morning' : h < 17 ? 'greeting_afternoon' : 'greeting_evening';
}

export default function Home() {
  const t = useT();
  const { initials, photoUri, name } = useProfile();
  const address = useDefaultAddress();
  const firstName = name.trim().split(' ')[0];
  const categories = useCatalog((s) => s.categories);
  const services = useCatalog((s) => s.services);
  const popular = services.filter((s) => s.popular);
  useAccountRefresh();
  const account = useAccount((s) => s.account);
  const bookings = useBooking((s) => s.bookings) ?? [];
  const bookedIds = new Set(bookings.filter((b) => b.status === 'completed').flatMap((b) => b.items.map((i) => i.serviceId)));
  const bookedBefore = services.filter((s) => bookedIds.has(s.id)).slice(0, 3);
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.ground }}>
      <StatusBar style="dark" />

      <View style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 14, gap: 14, borderBottomWidth: 1, borderColor: C.hairline }}>
        <Row style={{ gap: 12 }}>
          <Pressable onPress={() => router.push('/location')} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color={C.muted}>{t(greetingKey())}{firstName ? `, ${firstName}` : ''} 👋</Text>
              <Row style={{ gap: 5, marginTop: 2 }}>
                <Icon name="pin" size={15} color={C.brand} />
                <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>{address ? `${address.label} · ${address.area}` : 'Add your address'}</Text>
                <View style={{ transform: [{ rotate: '90deg' }] }}>
                  <Icon name="chevron" size={15} color={C.muted} />
                </View>
              </Row>
            </View>
          </Pressable>
          <Pressable accessibilityLabel="Notifications" onPress={() => router.push('/notifications')} style={tile}>
            <Icon name="bell" size={19} />
            {!!account?.unread && <View style={{ position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: radius.pill, backgroundColor: C.accent, borderWidth: 1.5, borderColor: C.sunken }} />}
          </Pressable>
          <Pressable accessibilityLabel="Edit profile" onPress={() => router.push('/profile-edit')}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={{ width: 40, height: 40, borderRadius: radius.pill }} />
            ) : (
              <Avatar initials={initials()} size={40} />
            )}
          </Pressable>
        </Row>

        <Pressable onPress={() => router.push('/search')} style={{ height: 46, borderRadius: radius.md, backgroundColor: C.sunken, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
          <Icon name="search" size={17} color={C.muted} />
          <Text variant="body" color={C.muted}>Search 'AC service', 'leaking tap'…</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 16, paddingBottom: 24 }}>
        {/* Offers */}
        <Row style={{ paddingHorizontal: space.screen, justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
          <Text variant="h2">Offers for you</Text>
          {!!address && <Text variant="small" color={C.muted}>{address.area}</Text>}
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, gap: 12 }}>
          {offers.map((o) => (
            <Pressable key={o.id} onPress={() => router.push(o.href)} style={{ width: 268, backgroundColor: o.bg, borderRadius: radius.card, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: o.fg }}>{o.title}</Text>
                <Text variant="small" color={o.dark ? C.onDark : o.fg} style={{ marginTop: 4, opacity: o.dark ? 1 : 0.8 }}>{o.subtitle}</Text>
                <View style={{ alignSelf: 'flex-start', marginTop: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: o.accent, borderRadius: radius.sm, paddingHorizontal: 9, paddingVertical: 4 }}>
                  <Text style={{ fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 12, color: o.accent, letterSpacing: 1 }}>{o.code}</Text>
                </View>
              </View>
              <View style={{ width: 46, height: 46, borderRadius: radius.pill, backgroundColor: o.dark ? C.dark2 : C.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={o.icon} size={24} color={o.accent} filled={o.icon === 'star'} strokeWidth={1.7} />
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* Categories */}
        <Row style={{ paddingHorizontal: space.screen, justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, marginBottom: 12 }}>
          <Text variant="h2">What needs fixing?</Text>
          <Pressable onPress={() => router.push('/search')}><Text variant="smallStrong" color={C.brandDark}>See all</Text></Pressable>
        </Row>
        <View style={{ paddingHorizontal: space.screen, flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 }}>
          {categories.map((c) => (
            <Pressable key={c.slug} onPress={() => router.push(`/category/${c.slug}`)} style={{ width: '25%', alignItems: 'center', gap: 7, marginBottom: 14 }}>
              <View style={{ width: 62, height: 62, borderRadius: radius.card, backgroundColor: C.tint[c.tint].bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {c.image ? (
                  <Image source={{ uri: c.image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                ) : (
                  <Icon name={c.icon} size={26} color={C.tint[c.tint].fg} strokeWidth={1.7} />
                )}
              </View>
              <Text variant="caption" center color={C.ink2} numberOfLines={2} style={{ fontFamily: 'Inter_500Medium' }}>{c.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Trust strip */}
        <Row style={{ marginHorizontal: space.screen, marginBottom: 20, backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, paddingVertical: 16 }}>
          {trustPoints.map((t, i) => (
            <View key={t.label} style={{ flex: 1, alignItems: 'center', gap: 8, borderLeftWidth: i === 0 ? 0 : 1, borderColor: C.hairline, paddingHorizontal: 6 }}>
              <Icon name={t.icon} size={22} color={C.brand} filled={t.icon === 'star' || t.icon === 'check'} />
              <Text variant="caption" center color={C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{t.label}</Text>
            </View>
          ))}
        </Row>

        {/* Plus */}
        {!account?.plusUntil && <Pressable onPress={() => router.push('/(tabs)/plus')} style={{ marginHorizontal: space.screen, marginBottom: 20, backgroundColor: C.dark, borderRadius: radius.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: C.surface }}>Fixora Plus — ₹499/yr</Text>
            <Text variant="small" color={C.onDark} style={{ marginTop: 3 }}>No visit fee and 10% off every booking.</Text>
          </View>
          <View style={{ backgroundColor: C.accent, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 9 }}>
            <Text variant="smallStrong" color={C.surface}>Join</Text>
          </View>
        </Pressable>}

        {/* Most booked */}
        <View style={{ paddingHorizontal: space.screen, marginBottom: 12 }}>
          <Text variant="h2">Most booked near you</Text>
          <Text variant="small" color={C.muted}>This week</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, gap: 12 }}>
          {popular.map((p) => (
            <Pressable key={p.id} onPress={() => router.push(`/service/${p.id}`)} style={{ width: 200, backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
              <View style={{ height: 96, backgroundColor: C.tint[p.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={p.icon} size={40} color={C.tint[p.tint].fg} strokeWidth={1.4} />
              </View>
              <View style={{ padding: 12 }}>
                <Text variant="bodyStrong" numberOfLines={2}>{p.name}</Text>
                <Row style={{ gap: 5, marginTop: 5 }}>
                  <Icon name="star" size={12} color={C.warn} filled />
                  <Text variant="small" style={{ fontFamily: 'Inter_600SemiBold' }}>{p.rating.toFixed(2)}</Text>
                  <Text variant="small" color={C.faint}>({p.reviews})</Text>
                </Row>
                <Text variant="price" style={{ marginTop: 7 }}>{inr(p.price)}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* Book again */}
        {bookedBefore.length > 0 && <View style={{ paddingHorizontal: space.screen, marginTop: 24, marginBottom: 12 }}>
          <Text variant="h2">Book again</Text>
          <Text variant="small" color={C.muted}>Your recent services</Text>
        </View>}
        <View style={{ paddingHorizontal: space.screen, gap: 10 }}>
          {bookedBefore.map((s) => (
            <Pressable key={s.id} onPress={() => router.push(`/service/${s.id}`)} style={{ backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: radius.md, backgroundColor: C.tint[s.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={s.icon} size={22} color={C.tint[s.tint].fg} strokeWidth={1.5} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{s.name}</Text>
                <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{s.durationLabel} · from {inr(s.price)}</Text>
              </View>
              <View style={{ borderWidth: 1.5, borderColor: C.brand, borderRadius: 9, paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text variant="smallStrong" color={C.brand}>Rebook</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const tile = {
  width: 40,
  height: 40,
  borderRadius: radius.md,
  backgroundColor: C.sunken,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};
