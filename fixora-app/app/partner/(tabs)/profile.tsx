import React from 'react';
import { Linking, Pressable, Share, View } from 'react-native';
import { router } from 'expo-router';
import { color as C, font, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Avatar, Row, Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Menu } from '@/components/Menu';
import { NotReady, useMe } from '@/components/Partner';
import { useAccount, useAccountRefresh } from '@/store/account';
import { useAuth } from '@/store/auth';
import { useCatalog } from '@/store/catalog';
import { LANGUAGES, useLang, useP } from '@/store/i18n';
import { initialsOf } from '@/store/profile';
import { LESSONS, profileSteps, tradeNames, usePartner } from '@/store/partner';
import { confirmAction, notify } from '@/lib/dialog';
import { formatPhone } from '@/lib/auth';
import { inr } from '@/lib/money';
import { STORE, VERSION } from '@/lib/version';

/** Where the browser preview can't share, say what would have been shared. */
const share = (message: string) => Share.share({ message }).catch(() => notify('Fixora', message));

export default function PartnerProfile() {
  useAccountRefresh();
  const p = useP();
  const me = useMe();
  const earnings = usePartner((s) => s.earnings);
  const user = useAuth((s) => s.user);
  const account = useAccount((s) => s.account);
  const categories = useCatalog((s) => s.categories);
  const language = useLang((s) => LANGUAGES.find((l) => l.code === s.code)?.native);
  if (!me) return <NotReady />;

  const left = profileSteps(me, user).filter((s) => !s.done).length;
  const owed = earnings?.owedToFixora ?? 0;
  const approved = me.status === 'approved';
  const facts = [
    earnings?.rating && `${earnings.rating.toFixed(1)} ★`,
    !!earnings?.jobsDone && p('{n} jobs done', { n: earnings.jobsDone }),
  ].filter(Boolean).join(' · ');

  const shareMe = () =>
    share(`${me.name}\n${tradeNames(me, categories)}\n${[approved && p('Checked by Fixora'), facts].filter(Boolean).join(' · ')}\n${p('Book on the Fixora app.')}`);

  const support = () => router.push({ pathname: '/support', params: { for: 'professionals' } });

  const links: [string, () => void][] = [
    [p('Contact us'), support],
    [p('Terms of use'), () => router.push({ pathname: '/terms', params: { for: 'professionals' } })],
    [p('Privacy policy'), () => router.push('/privacy')],
    [p('Welfare policy'), () => router.push('/partner/welfare')],
    [p('Rate us on the Play Store'), () => { Linking.openURL(STORE).catch(() => notify(p("Couldn't open the store"), p('Please try again later.'))); }],
    [p('Go to the customer app'), () => router.replace('/(tabs)')],
    [p('Log out'), () => confirmAction(p('Log out?'), p('You can log in again with your mobile number.'), p('Log out'), () => useAuth.getState().signOut())],
  ];

  return (
    <Screen contentStyle={{ paddingBottom: 32, gap: 14 }}>
      <Row style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 16, paddingBottom: 18, gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Text variant="h1">{me.name}</Text>
          <Text variant="body" color={C.muted} style={{ marginTop: 2 }}>{[formatPhone(me.phone), facts].filter(Boolean).join(' · ')}</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={shareMe} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12, alignSelf: 'flex-start' }}>
            <Icon name="share" size={16} color={C.brandDark} />
            <Text variant="bodyStrong" color={C.brandDark}>{p('Share my details')}</Text>
          </Pressable>
        </View>
        <Avatar initials={initialsOf(me.name)} size={58} bg={C.accent} />
      </Row>

      <Menu
        items={[
          { label: p('Complete profile'), icon: 'user', meta: left ? p('{n} left', { n: left }) : p('Done'), go: '/partner/details' },
          { label: p('My team'), icon: 'team', meta: me.helpers.length ? String(me.helpers.length) : undefined, go: '/partner/team' },
          { label: p('Job history'), icon: 'calendar', go: '/partner/history' },
          { label: p('My work area'), icon: 'pin', meta: `${me.travelKm} km`, go: '/partner/area' },
          { label: p('Balance with Fixora'), icon: 'wallet', meta: owed ? inr(Math.abs(owed)) : undefined, go: '/partner/earnings' },
          { label: p('Training'), icon: 'book', meta: `${me.trainingDone.length}/${LESSONS.length}`, go: '/partner/training' },
          { label: p('Help centre'), icon: 'headset', go: support },
          user?.login_email
            ? { label: p('Email'), icon: 'mail', meta: p('Verified'), go: '/profile-edit' }
            : { label: p('Verify email'), icon: 'mail', go: '/login?link=email' },
          { label: p('Invite another professional'), icon: 'gift', go: () => { share(`${p('I work with Fixora. You can get jobs near you too. Install the Fixora app and tap "Work with Fixora".')}\n${STORE}`); } },
        ]}
      />

      <Menu
        items={[
          { label: p('Bank and tax details'), icon: 'bank', meta: me.bank ? undefined : p('Add'), go: '/partner/bank' },
          { label: p('WhatsApp updates'), icon: 'chat', meta: account ? (account.offersOff.includes('whatsapp') ? p('Off') : p('On')) : undefined, go: '/settings' },
          { label: p('Change language'), icon: 'globe', meta: language, go: '/language' },
        ]}
      />

      <View style={{ paddingHorizontal: space.xxl, paddingTop: 6 }}>
        {links.map(([label, go]) => (
          <Pressable key={label} accessibilityRole="button" onPress={go} style={{ minHeight: 42, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.medium, fontSize: 14, color: C.muted }}>{label}</Text>
          </Pressable>
        ))}
        <Text variant="caption" color={C.hint} style={{ marginTop: 10 }}>Fixora {VERSION}</Text>
      </View>
    </Screen>
  );
}
