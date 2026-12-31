import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button, Badge } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { useAccount, useAccountRefresh } from '@/store/account';
import { inr } from '@/lib/money';

/** Explains how to pay. There is nothing to save here on purpose: we never hold card or UPI details. */
export default function PaymentMethods() {
  useAccountRefresh();
  const account = useAccount((s) => s.account);
  const soon = account && !account.onlinePayments ? 'Coming soon' : undefined;
  const ways: { icon: IconName; name: string; note: string; badge?: string }[] = [
    { icon: 'navigate', name: 'UPI', note: 'Google Pay, PhonePe, Paytm or any UPI app', badge: soon },
    { icon: 'card', name: 'Credit and debit cards', note: 'Visa, Mastercard and RuPay', badge: soon },
    { icon: 'bank', name: 'Net banking', note: 'All major Indian banks', badge: soon },
    { icon: 'shield', name: 'Pay after the service', note: 'Check the work first, then pay the professional' },
  ];
  return (
    <Screen header={<Header title="Payment methods" />} contentStyle={{ padding: space.lg, gap: 12 }}>
      <Card raised>
        <Row style={{ gap: 13 }}>
          <Tile icon="wallet" />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Fixora wallet</Text>
            <Text variant="small" color={C.muted}>{account ? `${inr(account.wallet)} available` : 'Log in to see your balance'}</Text>
          </View>
          <Button title="Open" kind="secondary" style={{ minHeight: 40, paddingHorizontal: 18 }} onPress={() => router.push('/wallet')} />
        </Row>
      </Card>

      <Card raised pad={0}>
        {ways.map((w, i) => (
          <Row key={w.name} style={{ gap: 13, padding: 16, borderTopWidth: i ? 1 : 0, borderColor: C.hairline }}>
            <Tile icon={w.icon} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{w.name}</Text>
              <Text variant="small" color={C.muted}>{w.note}</Text>
            </View>
            {!!w.badge && <Badge label={w.badge} />}
          </Row>
        ))}
      </Card>

      <Row style={{ backgroundColor: C.brandSoft, borderRadius: radius.card, padding: 15, gap: 12, alignItems: 'flex-start' }}>
        <Icon name="lock" size={19} color={C.brandDark} />
        <Text variant="small" color={C.brandDark} style={{ flex: 1 }}>
          You choose how to pay when you book. Card and UPI details are typed on our payment partner's secure page, so Fixora never sees or stores them. Never share a card number, PIN or OTP with anyone, even if they say they're from Fixora.
        </Text>
      </Row>
    </Screen>
  );
}

function Tile({ icon }: { icon: IconName }) {
  return (
    <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={20} color={C.brandDark} />
    </View>
  );
}
