import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header, Overline } from '@/components/Screen';
import { Text, Card, Row } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { LoginFirst, Menu } from '@/components/Menu';
import { asUser, isLoggedIn, useAuth } from '@/store/auth';
import { useAccount, useAccountRefresh, type Channel } from '@/store/account';
import { request } from '@/lib/client';
import { confirmAction, notify } from '@/lib/dialog';
import { downloadMyData } from '@/lib/myData';
import { inr } from '@/lib/money';

const CHANNELS: { id: Channel; label: string; icon: IconName }[] = [
  { id: 'whatsapp', label: 'WhatsApp', icon: 'chat' },
  { id: 'push', label: 'App notifications', icon: 'bell' },
  { id: 'email', label: 'Email', icon: 'mail' },
  { id: 'sms', label: 'SMS', icon: 'doc' },
  { id: 'calls', label: 'Phone calls', icon: 'phone' },
];

export default function Settings() {
  useAccountRefresh();
  useAuth((s) => s.token); // re-render on logout
  const { account, setOffersOff } = useAccount();
  const [busy, setBusy] = useState(false);
  const off = account?.offersOff ?? [];

  const run = async (action: () => Promise<unknown>, failed: string) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      notify(failed, (e as Error).message);
    }
    setBusy(false);
  };

  const toggle = (id: Channel) =>
    run(() => setOffersOff(off.includes(id) ? off.filter((c) => c !== id) : [...off, id]), "Couldn't save that");

  const remove = () =>
    confirmAction(
      'Delete your account?',
      `Your name, contact details, addresses and messages will be erased, and you'll lose ${account?.wallet ? `the ${inr(account.wallet)} in your wallet` : 'your wallet'}${account?.plusUntil ? ', your Plus membership' : ''} and any unused gift cards you haven't shared. This can't be undone. We keep booking and payment amounts, without your name, because tax law asks us to.`,
      'Delete my account',
      () => run(async () => {
        await asUser((t) => request<null>(t, 'POST', '/account/delete', { confirm: true }));
        await useAuth.getState().signOut();
      }, "Couldn't delete your account")
    );

  if (!isLoggedIn()) return <Screen header={<Header title="Settings" />}><LoginFirst why="Log in to change your settings." /></Screen>;

  return (
    <Screen header={<Header title="Settings" />} contentStyle={{ paddingTop: 20 }}>
      <Overline>Offers and reminders</Overline>
      <Card pad={0} style={{ marginHorizontal: space.screen }}>
        {CHANNELS.map((c, i) => (
          <Row key={c.id} style={{ gap: 14, paddingHorizontal: 16, minHeight: 56, borderTopWidth: i ? 1 : 0, borderColor: C.hairline }}>
            <Icon name={c.icon} size={20} color={C.brandDark} strokeWidth={1.7} />
            <Text variant="body" style={{ flex: 1, fontSize: 15 }}>{c.label}</Text>
            <Switch accessibilityLabel={c.label} disabled={busy || !account} value={!off.includes(c.id)} onValueChange={() => toggle(c.id)} trackColor={{ true: C.brand, false: C.borderStrong }} thumbColor={C.surface} />
          </Row>
        ))}
      </Card>
      <Text variant="caption" color={C.muted} style={{ marginHorizontal: space.screen, marginTop: 10, marginBottom: 24 }}>
        We don't send offers yet; when we do, we'll follow these choices. Login codes and messages about your bookings always come through.
      </Text>

      <Overline>Privacy and data</Overline>
      <Menu
        items={[
          { label: 'Download my data', icon: 'download', go: () => { if (!busy) run(downloadMyData, "Couldn't get your data"); } },
          { label: 'Privacy Policy', icon: 'lock', go: '/privacy' },
        ]}
      />
      <Pressable accessibilityRole="button" disabled={busy} onPress={remove} style={{ alignSelf: 'center', padding: 18, marginTop: 8 }}>
        <Text variant="bodyStrong" color={C.danger}>Delete my account</Text>
      </Pressable>
    </Screen>
  );
}
