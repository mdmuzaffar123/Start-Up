import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { color as C, font, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Button, Card, Row, Text } from '@/components/ui';
import { Menu } from '@/components/Menu';
import { NotReady, useMe } from '@/components/Partner';
import { useAccount, useAccountRefresh } from '@/store/account';
import { useP } from '@/store/i18n';
import { usePartner, type Earnings } from '@/store/partner';
import { pay } from '@/store/payment';
import { notify } from '@/lib/dialog';
import { formatMoment } from '@/lib/slots';
import { inr, inrShort } from '@/lib/money';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function PartnerEarnings() {
  const p = useP();
  const me = useMe();
  const e = usePartner((s) => s.earnings);
  if (!me) return <NotReady />;
  const max = Math.max(1, ...(e?.days ?? []).map((d) => d.amount));

  return (
    <Screen bg={C.surface} contentStyle={{ paddingTop: 12, paddingBottom: 28, gap: 22 }}>
      <Text variant="h1" style={{ paddingHorizontal: space.screen }}>{p('Earnings')}</Text>
      {!e && <Text variant="body" color={C.muted} style={{ paddingHorizontal: space.screen }}>{p('Your earnings will show up here after your first job.')}</Text>}
      {e && (
        <>
          <View style={{ paddingHorizontal: space.screen }}>
            <Text variant="small" color={C.muted}>{p('This week')}</Text>
            <Text variant="priceLg" style={{ fontSize: 36, lineHeight: 42, marginTop: 2 }}>{inr(e.week)}</Text>
            <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{p('Jobs done: {n}', { n: e.weekJobs })} · {p('Today')} {inr(e.today)}</Text>
            <Row style={{ alignItems: 'flex-end', gap: 9, height: 124, marginTop: 14 }}>
              {e.days.map((d, i) => (
                <View key={d.date} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6, height: '100%' }}>
                  {d.amount > 0 && <Text style={{ fontFamily: font.semibold, fontSize: 10, color: C.ink2 }}>{inrShort(d.amount)}</Text>}
                  <View style={{ width: '100%', height: Math.max(4, Math.round((d.amount / max) * 78)), backgroundColor: d.amount ? C.brand : C.border, borderRadius: 5 }} />
                  <Text variant="caption" color={C.muted}>{p(DAYS[i])}</Text>
                </View>
              ))}
            </Row>
          </View>

          <Balance e={e} hasBank={!!me.bank} />

          <Menu
            items={[
              { label: p('Job history'), icon: 'calendar', meta: String(e.jobsDone), go: '/partner/history' },
              { label: p('Bank and tax details'), icon: 'bank', meta: me.bank ? undefined : p('Add'), go: '/partner/bank' },
            ]}
          />

          {e.settlements.length > 0 && (
            <View style={{ paddingHorizontal: space.screen }}>
              <Text variant="h3" style={{ marginBottom: 4 }}>{p('Payments with Fixora')}</Text>
              {e.settlements.map((s) => (
                <Row key={s.note + s.createdAt} style={{ gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{s.amount > 0 ? p('You paid Fixora') : p('Fixora paid you')}</Text>
                    <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{formatMoment(s.createdAt)}</Text>
                  </View>
                  <Text variant="price">{inr(Math.abs(s.amount))}</Text>
                </Row>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

/** Who owes whom: cash the worker took includes Fixora's share, and online payments include the worker's. */
function Balance({ e, hasBank }: { e: Earnings; hasBank: boolean }) {
  useAccountRefresh();
  const p = useP();
  const account = useAccount((s) => s.account);
  const [busy, setBusy] = useState(false);
  const owed = e.owedToFixora;

  const settle = async () => {
    setBusy(true);
    try {
      await pay({ purpose: 'settle', method: 'online' });
    } catch (err) {
      notify(p("Couldn't start the payment"), (err as Error).message);
    }
    await usePartner.getState().refresh();
    setBusy(false);
  };

  return (
    <Card style={{ marginHorizontal: space.screen, backgroundColor: owed > 0 ? C.accentSoft : C.brandTint, gap: 4 }}>
      <Row style={{ justifyContent: 'space-between', gap: 12 }}>
        <Text variant="h3" style={{ flex: 1 }}>{owed > 0 ? p('You owe Fixora') : owed < 0 ? p('Fixora owes you') : p('All settled')}</Text>
        <Text variant="price" style={{ fontSize: 22 }}>{inr(Math.abs(owed))}</Text>
      </Row>
      <Text variant="small" color={C.ink2}>
        {owed > 0
          ? p("This is Fixora's share of the money customers gave you.")
          : owed < 0
          ? hasBank ? p("We'll send this to your bank account or UPI.") : p('Add your bank details so we can send it.')
          : p('Nobody owes anything right now.')}
      </Text>
      {owed > 0 && account?.onlinePayments && <Button title={busy ? p('Please wait…') : p('Pay {amount}', { amount: inr(owed) })} full disabled={busy} style={{ marginTop: 10 }} onPress={settle} />}
      {owed < 0 && !hasBank && <Button title={p('Add bank details')} full style={{ marginTop: 10 }} onPress={() => router.push('/partner/bank')} />}
    </Card>
  );
}
