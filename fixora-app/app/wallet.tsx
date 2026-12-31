import React, { useState } from 'react';
import { View, Pressable, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { isLoggedIn } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';
import { pay } from '@/store/payment';
import { formatMoment } from '@/lib/slots';
import { inr } from '@/lib/money';

const QUICK = [200, 500, 1000, 2000];
const MIN = 10;
const MAX_BALANCE = 10000;

export default function Wallet() {
  useAccountRefresh();
  const { account, error } = useAccount();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const amt = parseInt(amount || '0', 10);
  const room = MAX_BALANCE - (account?.wallet ?? 0);

  const openSheet = () => {
    setAmount('');
    setProblem(null);
    setAdding(true);
  };

  const add = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await pay({ purpose: 'topup', amount: amt, method: 'online' }, 'back');
      setAdding(false);
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  };

  if (!account) {
    return (
      <Screen edges={['top']} header={<Header title="Wallet" />} contentStyle={{ padding: space.xxl, paddingTop: 60, gap: 16 }}>
        <Text variant="body" center color={C.muted}>{isLoggedIn() ? error ?? 'Loading your wallet…' : 'Log in to use your Fixora wallet.'}</Text>
        {!isLoggedIn() && <Button title="Log in" onPress={() => router.push('/login')} />}
      </Screen>
    );
  }

  return (
    <Screen edges={['top']} header={<Header title="Wallet" />}>
      <Card style={{ margin: space.lg, marginBottom: 12, backgroundColor: C.dark }}>
        <Row style={{ gap: 8, marginBottom: 2 }}>
          <Icon name="wallet" size={16} color={C.onDarkFaint} />
          <Text variant="small" color={C.onDarkFaint}>Fixora wallet balance</Text>
        </Row>
        <Text variant="priceLg" color={C.surface} style={{ marginTop: 4 }}>{inr(account.wallet)}</Text>
        <Text variant="caption" color={C.brandMint} style={{ marginTop: 4 }}>Use it for bookings, tips and Fixora Plus</Text>
        {account.onlinePayments && room >= MIN && (
          <Button title="Add money" kind="secondary" left={<Icon name="plus" size={16} color={C.ink} />} style={{ marginTop: 17, minHeight: 44, backgroundColor: C.surface, borderWidth: 0 }} onPress={openSheet} />
        )}
      </Card>

      <Pressable onPress={() => router.push('/refer')} style={{ marginHorizontal: space.lg, marginBottom: 12, backgroundColor: C.accentSoft, borderRadius: radius.card, padding: 16, flexDirection: 'row', gap: 13, alignItems: 'center' }}>
        <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gift" size={19} color={C.surface} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15 }}>Give {inr(account.referral.reward)}, get {inr(account.referral.reward)}</Text>
          <Text variant="caption" color="#7A4A20" style={{ marginTop: 2 }}>Invite neighbours and earn into your wallet.</Text>
        </View>
        <Icon name="chevron" size={16} color={C.accentInk} />
      </Pressable>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 13 }}>Transactions</Text>
        {account.entries.length === 0 && <Text variant="small" color={C.muted}>Nothing yet. Refunds, rewards and payments show up here.</Text>}
        {account.entries.map((t, i) => {
          const credit = t.amount > 0;
          return (
            <Row key={i} style={{ gap: 12, paddingVertical: 11, borderBottomWidth: i < account.entries.length - 1 ? 1 : 0, borderColor: C.hairline }}>
              <View style={{ width: 34, height: 34, borderRadius: radius.pill, backgroundColor: credit ? C.successSoft : C.sunken, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: credit ? C.success : C.ink2 }}>{credit ? '+' : '−'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="small" style={{ fontFamily: 'Inter_500Medium' }}>{t.label}</Text>
                <Text variant="caption" color={C.faint} style={{ marginTop: 2 }}>{formatMoment(t.createdAt)}</Text>
              </View>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: credit ? C.success : C.ink2 }}>{inr(Math.abs(t.amount))}</Text>
            </Row>
          );
        })}
      </Card>

      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(18,22,20,0.45)' }} onPress={() => setAdding(false)} />
        <View style={{ backgroundColor: C.ground, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: space.lg, paddingBottom: 34 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 999, backgroundColor: C.borderStrong, marginBottom: 18 }} />
          <Text variant="h2" style={{ marginBottom: 4 }}>Add money</Text>
          <Text variant="small" color={C.muted} style={{ marginBottom: 16 }}>Pay by UPI, card or net banking. Wallet money can be spent on Fixora, but not withdrawn.</Text>
          <Row style={{ borderWidth: 1.5, borderColor: amt >= MIN ? C.brand : C.border, backgroundColor: C.surface, borderRadius: radius.md, height: 58, paddingHorizontal: 16, gap: 8, marginBottom: 12 }}>
            <Text variant="priceLg" style={{ fontSize: 26 }}>₹</Text>
            <TextInput
              accessibilityLabel="Amount"
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, '').slice(0, 5))}
              placeholder="0"
              placeholderTextColor={C.faint}
              keyboardType="number-pad"
              autoFocus
              style={{ flex: 1, minWidth: 0, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: C.ink }}
            />
          </Row>
          <Row style={{ gap: 8, marginBottom: 18 }}>
            {QUICK.map((q) => (
              <Pressable key={q} onPress={() => setAmount(String(q))} style={{ flex: 1, borderWidth: 1.5, borderColor: C.borderStrong, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center' }}>
                <Text variant="smallStrong" color={C.ink2}>₹{q}</Text>
              </Pressable>
            ))}
          </Row>
          <Button title={busy ? 'Opening…' : amt >= MIN ? `Add ${inr(amt)}` : `Enter ${inr(MIN)} or more`} full disabled={busy || amt < MIN || amt > room} onPress={add} />
          {amt > room && <Text variant="caption" center color={C.accentInk} style={{ marginTop: 10 }}>You can add up to {inr(room)} more.</Text>}
          {!!problem && <Text variant="caption" center color={C.danger} style={{ marginTop: 10 }}>{problem}</Text>}
        </View>
      </Modal>
    </Screen>
  );
}
