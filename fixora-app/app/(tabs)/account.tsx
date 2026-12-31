import React from 'react';
import { View, Pressable, Image, Alert, Linking } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Overline } from '@/components/Screen';
import { Text, Card, Row, Avatar, Button } from '@/components/ui';
import { Icon, IconName } from '@/components/Icon';
import { useProfile } from '@/store/profile';
import { isLoggedIn, useAuth } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';
import { formatMoment } from '@/lib/slots';
import { inr } from '@/lib/money';
import { groupBookings, useBooking } from '@/store/booking';
import { useT, useLang, LANGUAGES } from '@/store/i18n';

type Item = { key: string; icon: IconName; meta?: string; href?: string; onPress?: () => void };

function rateApp() {
  Alert.alert('Enjoying Fixora?', 'A quick rating helps us a lot. Open the store to rate the app?', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Rate 5★', onPress: () => Linking.openURL('https://play.google.com/store/apps/details?id=com.fixora.app').catch(() => {}) },
  ]);
}

export default function Account() {
  const t = useT();
  useAuth((s) => s.token); // re-render on login and logout
  const { name, phone, email, photoUri, initials } = useProfile();
  const bookings = useBooking((s) => s.bookings) ?? [];
  const upcoming = groupBookings(bookings).upcoming.length;
  useAccountRefresh();
  const account = useAccount((s) => s.account);
  const loggedIn = isLoggedIn();
  const saved = bookings.filter((b) => b.status !== 'cancelled').reduce((sum, b) => sum + b.discount, 0);
  const ratings = bookings.flatMap((b) => (b.rating ? [b.rating] : []));
  const stats = [
    { value: String(bookings.length), label: 'Bookings' },
    { value: inr(saved), label: 'Saved' },
    { value: ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '–', label: 'Rating given' },
  ];
  const wallet = account ? inr(account.wallet) : '–';
  const plusUntil = account?.plusUntil ? formatMoment(account.plusUntil).split(',')[0] : null;
  const langCode = useLang((s) => s.code);
  const langName = LANGUAGES.find((l) => l.code === langCode)?.native ?? 'English';

  const g1: Item[] = [
    { key: 'm_bookings', icon: 'calendar', meta: upcoming ? String(upcoming) : undefined, href: '/(tabs)/bookings' },
    { key: 'm_saved', icon: 'bookmark', href: '/saved' },
    { key: 'm_addresses', icon: 'pin', href: '/location' },
    { key: 'm_reviews', icon: 'star', href: '/rate' },
    { key: 'm_warranty', icon: 'shield', href: '/support' },
  ];
  const g2: Item[] = [
    { key: 'm_wallet', icon: 'wallet', meta: wallet, href: '/wallet' },
    { key: 'm_refer', icon: 'gift', meta: account ? `Get ${inr(account.referral.reward)}` : undefined, href: '/refer' },
    { key: 'm_plus', icon: 'star', meta: plusUntil ? 'Member' : undefined, href: '/(tabs)/plus' },
    { key: 'm_partner', icon: 'wrench', href: '/partner' },
    { key: 'm_language', icon: 'globe', meta: langName, href: '/language' },
  ];
  const g3: Item[] = [
    { key: 'm_help', icon: 'headset', href: '/support' },
    { key: 'm_terms', icon: 'doc', href: '/terms' },
    { key: 'm_privacy', icon: 'lock', href: '/privacy' },
    { key: 'm_rate', icon: 'star', onPress: rateApp },
  ];

  return (
    <Screen edges={['top']}>
      <View style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 16, paddingBottom: 20, marginBottom: 14 }}>
        <Row style={{ gap: 14 }}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={{ width: 58, height: 58, borderRadius: radius.pill }} />
          ) : (
            <Avatar initials={initials()} size={58} />
          )}
          <View style={{ flex: 1 }}>
            <Text variant="h1">{name || 'Add your name'}</Text>
            <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{[phone, email].filter(Boolean).join(' · ')}</Text>
          </View>
          <Button title={t('acc_edit')} kind="secondary" left={<Icon name="edit" size={15} color={C.ink} />} style={{ minHeight: 40, paddingHorizontal: 14 }} onPress={() => router.push('/profile-edit')} />
        </Row>

        <Row style={{ gap: 10, marginTop: 18 }}>
          {stats.map((s) => (
            <View key={s.label} style={{ flex: 1, backgroundColor: C.ground, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 19 }}>{s.value}</Text>
              <Text variant="caption" center color={C.muted} style={{ marginTop: 3 }}>{s.label}</Text>
            </View>
          ))}
        </Row>
      </View>

      <Pressable onPress={() => router.push('/(tabs)/plus')} style={{ marginHorizontal: space.screen, marginBottom: 14, backgroundColor: C.dark, borderRadius: radius.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="star" size={20} color={C.surface} filled />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: C.surface }}>{plusUntil ? 'Fixora Plus member' : 'Join Fixora Plus'}</Text>
          <Text variant="caption" color={C.onDark} style={{ marginTop: 2 }}>{plusUntil ? `Until ${plusUntil}` : 'No visit fee and 10% off every booking'}</Text>
        </View>
        <Icon name="chevron" size={16} color={C.faint} />
      </Pressable>

      <Row style={{ gap: 12, marginHorizontal: space.screen, marginBottom: 18 }}>
        <Pressable onPress={() => router.push('/wallet')} style={{ flex: 1, backgroundColor: C.brandSoft, borderRadius: radius.card, padding: 15 }}>
          <Row style={{ gap: 7, marginBottom: 6 }}>
            <Icon name="wallet" size={16} color={C.brandDark} />
            <Text variant="small" color={C.brandDark}>Fixora wallet</Text>
          </Row>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: C.brandDark }}>{wallet}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/refer')} style={{ flex: 1, backgroundColor: C.accentSoft, borderRadius: radius.card, padding: 15 }}>
          <Row style={{ gap: 7, marginBottom: 6 }}>
            <Icon name="gift" size={16} color="#8A4A18" />
            <Text variant="small" color="#8A4A18">Refer & earn</Text>
          </Row>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: '#8A4A18' }}>{account ? inr(account.referral.reward) : 'Invite'}</Text>
        </Pressable>
      </Row>

      <Overline>{t('sec_bookings')}</Overline>
      <MenuGroup items={g1} t={t} />

      <Overline style={{ marginTop: 6 }}>{t('sec_account')}</Overline>
      <MenuGroup items={g2} t={t} />

      <Overline style={{ marginTop: 6 }}>{t('sec_support')}</Overline>
      <MenuGroup items={g3} t={t} />

      <View style={{ paddingHorizontal: space.lg, paddingTop: 4 }}>
        {loggedIn ? (
          <Button title={t('acc_logout')} kind="secondary" full style={{ minHeight: 46, borderColor: C.accentEdge }} onPress={() => useAuth.getState().signOut()} />
        ) : (
          <Button title="Log in" full style={{ minHeight: 46 }} onPress={() => router.push('/login')} />
        )}
        <Text variant="caption" center color={C.hint} style={{ marginTop: 12 }}>Fixora v0.1.0 · Made in Noida</Text>
      </View>
    </Screen>
  );
}

function MenuGroup({ items, t }: { items: Item[]; t: (k: string) => string }) {
  return (
    <Card pad={0} style={{ marginHorizontal: space.screen, marginBottom: 12, overflow: 'hidden' }}>
      {items.map((m, i) => (
        <Pressable
          key={m.key}
          onPress={() => (m.onPress ? m.onPress() : router.push(m.href as any))}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderColor: C.hairline }}
        >
          <View style={{ width: 34, height: 34, borderRadius: radius.md, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={m.icon} size={18} color={C.ink2} strokeWidth={1.7} />
          </View>
          <Text variant="body" style={{ flex: 1 }}>{t(m.key)}</Text>
          {!!m.meta && <Text variant="small" color={C.faint}>{m.meta}</Text>}
          <Icon name="chevron" size={16} color={C.hint} />
        </Pressable>
      ))}
    </Card>
  );
}
