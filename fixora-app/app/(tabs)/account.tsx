import React from 'react';
import { View, Pressable, Image } from 'react-native';
import { router, type Href } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Row, Avatar, Button } from '@/components/ui';
import { Icon, IconName } from '@/components/Icon';
import { Menu } from '@/components/Menu';
import { photos } from '@/data/photos';
import { useProfile } from '@/store/profile';
import { isLoggedIn, useAuth } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';
import { useDefaultAddress } from '@/store/addresses';
import { activeBooking, groupBookings, useBooking } from '@/store/booking';
import { useT, useLang, LANGUAGES } from '@/store/i18n';
import { inr } from '@/lib/money';
import { VERSION } from '@/lib/version';

export default function Account() {
  const t = useT();
  useAuth((s) => s.token); // re-render on login and logout
  const loggedIn = isLoggedIn();
  const { name, phone, email, photoUri, initials } = useProfile();
  const bookings = useBooking((s) => s.bookings);
  const upcoming = groupBookings(bookings ?? []).upcoming.length;
  useAccountRefresh();
  const account = useAccount((s) => s.account);
  const address = useDefaultAddress();
  const langCode = useLang((s) => s.code);
  const incomplete = loggedIn && (!name || !email);

  const shortcuts: { label: string; icon: IconName; go: Href; count?: number }[] = [
    { label: t('m_bookings'), icon: 'calendar', go: '/(tabs)/bookings', count: upcoming },
    { label: t('m_saved'), icon: 'bookmark', go: '/saved' },
    { label: t('m_help'), icon: 'headset', go: '/support' },
  ];

  return (
    <Screen edges={['top']} contentStyle={{ gap: 14, paddingBottom: activeBooking(bookings) ? 100 : 24 }}>
      <View style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 16, paddingBottom: 20 }}>
        {incomplete && (
          <Row style={{ backgroundColor: C.accentSoft, borderRadius: radius.md, paddingLeft: 13, paddingRight: 6, paddingVertical: 6, gap: 9, marginBottom: 18 }}>
            <Icon name="info" size={17} color={C.accentInk} />
            <Text variant="smallStrong" color={C.accentInk} style={{ flex: 1 }}>{t('acc_incomplete')}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push('/profile-edit')} style={{ backgroundColor: C.accentInk, borderRadius: radius.sm, paddingHorizontal: 13, paddingVertical: 8 }}>
              <Text variant="smallStrong" color={C.surface}>{t('acc_complete')}</Text>
            </Pressable>
          </Row>
        )}
        <Row style={{ gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.5 }}>{name || (loggedIn ? 'Add your name' : 'Welcome')}</Text>
            <Text variant="small" color={C.muted} style={{ marginTop: 4 }}>{[phone, email].filter(Boolean).join(' · ') || 'Log in to see your bookings and wallet'}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('acc_edit')} onPress={() => router.push('/profile-edit')}>
            {photoUri
              ? <Image source={{ uri: photoUri }} style={{ width: 58, height: 58, borderRadius: radius.pill }} />
              : <Avatar initials={initials()} size={58} />}
            <View style={{ position: 'absolute', right: -4, bottom: -2, width: 24, height: 24, borderRadius: radius.pill, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="edit" size={12} color={C.ink} />
            </View>
          </Pressable>
        </Row>

        <Row style={{ gap: 10, marginTop: 22, alignItems: 'stretch' }}>
          {shortcuts.map((s) => (
            <Pressable key={s.label} accessibilityRole="button" onPress={() => router.push(s.go)} style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: radius.card, paddingVertical: 16, paddingHorizontal: 6, alignItems: 'center', gap: 9 }}>
              <Icon name={s.icon} size={24} color={C.brand} strokeWidth={1.6} />
              <Text variant="caption" center style={{ fontFamily: font.semibold }}>{s.label}</Text>
              {!!s.count && (
                <View style={{ position: 'absolute', top: 9, right: 9, minWidth: 19, height: 19, borderRadius: radius.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
                  <Text variant="caption" color={C.surface} style={{ fontFamily: font.bold, fontSize: 10.5 }}>{s.count}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </Row>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/refer')} style={{ marginHorizontal: space.screen, backgroundColor: C.brandDark, borderRadius: radius.card, overflow: 'hidden', flexDirection: 'row' }}>
        <View style={{ flex: 1, padding: 16, alignItems: 'flex-start' }}>
          <Text style={{ fontFamily: font.display, fontSize: 18, lineHeight: 23, color: C.surface }}>{account ? `Invite a friend, both get ${inr(account.referral.reward)}` : 'Invite friends and earn'}</Text>
          <Text variant="caption" color={C.brandMint} style={{ marginTop: 5 }}>When their first visit is done</Text>
          <View style={{ backgroundColor: C.accent, borderRadius: radius.md, paddingHorizontal: 15, paddingVertical: 8, marginTop: 13 }}>
            <Text variant="smallStrong" color={C.surface}>Refer now</Text>
          </View>
        </View>
        <View style={{ width: 128 }}>
          <Image source={photos.couple} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" accessible={false} />
        </View>
      </Pressable>

      <Menu
        items={[
          { label: t('m_plus'), icon: 'star', meta: account?.plusUntil ? 'Member' : undefined, go: '/(tabs)/plus' },
          { label: t('m_wallet'), icon: 'wallet', meta: account ? inr(account.wallet) : undefined, go: '/wallet' },
          { label: t('m_gift'), icon: 'gift', go: '/gift-cards' },
          { label: t('m_rating'), icon: 'check', meta: account?.customerRating ? `${account.customerRating.toFixed(1)} ★` : undefined, go: '/my-rating' },
          { label: t('m_addresses'), icon: 'pin', meta: address?.label, go: '/location' },
          { label: t('m_payment'), icon: 'card', go: '/payment-methods' },
          { label: t('m_language'), icon: 'globe', meta: LANGUAGES.find((l) => l.code === langCode)?.native, go: '/language' },
          { label: t('m_settings'), icon: 'gear', go: '/settings' },
          { label: t('m_partner'), icon: 'wrench', go: '/partner' },
          { label: t('m_about'), icon: 'info', go: '/about' },
        ]}
      />

      <View style={{ paddingHorizontal: space.screen }}>
        {loggedIn
          ? <Button title={t('acc_logout')} kind="secondary" full style={{ minHeight: 48, borderColor: C.accentEdge }} onPress={() => useAuth.getState().signOut()} />
          : <Button title="Log in" full style={{ minHeight: 48 }} onPress={() => router.push('/login')} />}
        <Text variant="caption" center color={C.muted} style={{ marginTop: 12 }}>Fixora {VERSION}</Text>
      </View>
    </Screen>
  );
}
