import React, { useState } from 'react';
import { View, Pressable, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon, IconName } from '@/components/Icon';
import { inr } from '@/lib/money';

const txns = [
  { label: 'Referral bonus — Priya S.', date: '28 Dec, 7:12 PM', amount: '₹150', credit: true },
  { label: 'Deep cleaning FIX-2A7K41', date: '31 Dec, 4:12 PM', amount: '₹3,805', credit: false },
  { label: 'Refund — pest control slot', date: '19 Dec, 11:04 AM', amount: '₹899', credit: true },
  { label: 'Added via UPI', date: '12 Dec, 9:38 AM', amount: '₹500', credit: true },
];

const addSources: { id: string; label: string; meta: string; icon: IconName; bg: string; fg: string }[] = [
  { id: 'upi', label: 'UPI', meta: 'aarav@okaxis · instant', icon: 'rupee', bg: C.brandSoft, fg: C.brand },
  { id: 'card', label: 'Credit / Debit card', meta: 'HDFC •••• 7712', icon: 'card', bg: '#EAEDF6', fg: '#3C4A8B' },
  { id: 'bank', label: 'Net banking', meta: 'From your bank account', icon: 'bank', bg: '#EDEDF7', fg: '#5B4A8B' },
];

const QUICK = [200, 500, 1000, 2000];

export default function Wallet() {
  const [balance, setBalance] = useState(420);
  const [sheet, setSheet] = useState<'add' | 'withdraw' | null>(null);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('upi');

  const amt = parseInt(amount || '0', 10);

  const confirm = () => {
    if (sheet === 'add' && amt > 0) setBalance((b) => b + amt);
    if (sheet === 'withdraw' && amt > 0) setBalance((b) => Math.max(0, b - amt));
    setSheet(null);
    setAmount('');
  };

  return (
    <Screen edges={['top']} header={<Header title="Wallet & payments" />}>
      <Card style={{ margin: space.lg, marginBottom: 12, backgroundColor: C.dark }}>
        <Row style={{ gap: 8, marginBottom: 2 }}>
          <Icon name="wallet" size={16} color={C.onDarkFaint} />
          <Text variant="small" color={C.onDarkFaint}>Fixora wallet balance</Text>
        </Row>
        <Text variant="priceLg" color={C.surface} style={{ marginTop: 4 }}>{inr(balance)}</Text>
        <Text variant="caption" color={C.brandMint} style={{ marginTop: 4 }}>₹150 referral credit expires 31 Mar 2027</Text>
        <Row style={{ gap: 10, marginTop: 17 }}>
          <Button title="Add money" kind="secondary" left={<Icon name="plus" size={16} color={C.ink} />} style={{ flex: 1, minHeight: 44, backgroundColor: C.surface, borderWidth: 0 }} onPress={() => { setSheet('add'); setAmount(''); }} />
          <Button title="Withdraw" kind="dark" style={{ flex: 1, minHeight: 44, borderWidth: 1.5, borderColor: '#2E7A6B', backgroundColor: 'transparent' }} onPress={() => { setSheet('withdraw'); setAmount(''); }} />
        </Row>
      </Card>

      <Pressable onPress={() => router.push('/refer')} style={{ marginHorizontal: space.lg, marginBottom: 12, backgroundColor: C.accentSoft, borderRadius: radius.card, padding: 16, flexDirection: 'row', gap: 13, alignItems: 'center' }}>
        <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gift" size={19} color={C.surface} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15 }}>Give ₹150, get ₹150</Text>
          <Text variant="caption" color="#7A4A20" style={{ marginTop: 2 }}>Invite neighbours and earn into your wallet.</Text>
        </View>
        <Icon name="chevron" size={16} color={C.accentInk} />
      </Pressable>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 13 }}>Transactions</Text>
        {txns.map((t, i) => (
          <Row key={i} style={{ gap: 12, paddingVertical: 11, borderBottomWidth: i < txns.length - 1 ? 1 : 0, borderColor: C.hairline }}>
            <View style={{ width: 34, height: 34, borderRadius: radius.pill, backgroundColor: t.credit ? C.successSoft : C.sunken, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: t.credit ? C.success : C.ink2 }}>{t.credit ? '+' : '−'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="small" style={{ fontFamily: 'Inter_500Medium' }}>{t.label}</Text>
              <Text variant="caption" color={C.faint} style={{ marginTop: 2 }}>{t.date}</Text>
            </View>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: t.credit ? C.success : C.ink2 }}>{t.amount}</Text>
          </Row>
        ))}
      </Card>

      {/* Add / Withdraw sheet */}
      <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(18,22,20,0.45)' }} onPress={() => setSheet(null)} />
        <View style={{ backgroundColor: C.ground, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: space.lg, paddingBottom: 34 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 999, backgroundColor: C.borderStrong, marginBottom: 18 }} />
          <Text variant="h2" style={{ marginBottom: 4 }}>{sheet === 'add' ? 'Add money' : 'Withdraw to bank'}</Text>
          <Text variant="small" color={C.muted} style={{ marginBottom: 16 }}>
            {sheet === 'add' ? 'Top up your Fixora wallet for faster checkout.' : `Available to withdraw: ${inr(balance)}`}
          </Text>

          <Row style={{ borderWidth: 1.5, borderColor: amt > 0 ? C.brand : C.border, backgroundColor: C.surface, borderRadius: radius.md, height: 58, paddingHorizontal: 16, gap: 8, marginBottom: 12 }}>
            <Text variant="priceLg" style={{ fontSize: 26 }}>₹</Text>
            <TextInput
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="0"
              placeholderTextColor={C.faint}
              keyboardType="number-pad"
              autoFocus
              style={{ flex: 1, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: C.ink }}
            />
          </Row>

          <Row style={{ gap: 8, marginBottom: 18 }}>
            {QUICK.map((q) => (
              <Pressable key={q} onPress={() => setAmount(String(q))} style={{ flex: 1, borderWidth: 1.5, borderColor: C.borderStrong, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center' }}>
                <Text variant="smallStrong" color={C.ink2}>₹{q}</Text>
              </Pressable>
            ))}
          </Row>

          {sheet === 'add' ? (
            <>
              <Text variant="overline" color={C.muted} style={{ marginBottom: 10 }}>Add using</Text>
              <View style={{ gap: 9, marginBottom: 20 }}>
                {addSources.map((src) => {
                  const on = source === src.id;
                  return (
                    <Pressable key={src.id} onPress={() => setSource(src.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: on ? C.brandTint : C.surface, borderRadius: radius.card, padding: 13 }}>
                      <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: src.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name={src.icon} size={19} color={src.fg} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyStrong">{src.label}</Text>
                        <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{src.meta}</Text>
                      </View>
                      <View style={{ width: 18, height: 18, borderRadius: radius.pill, borderWidth: 2, borderColor: on ? C.brand : '#C3CAC3', backgroundColor: on ? C.brand : C.surface }} />
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <View style={{ backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 20 }}>
              <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: '#EDEDF7', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="bank" size={19} color="#5B4A8B" />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">HDFC Bank •••• 4418</Text>
                <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>Arrives in 2–4 hours · no fee</Text>
              </View>
            </View>
          )}

          <Button
            title={sheet === 'add' ? (amt > 0 ? `Add ${inr(amt)}` : 'Enter an amount') : amt > 0 ? `Withdraw ${inr(amt)}` : 'Enter an amount'}
            full
            disabled={amt <= 0 || (sheet === 'withdraw' && amt > balance)}
            onPress={confirm}
          />
          {sheet === 'withdraw' && amt > balance && (
            <Text variant="caption" center color={C.accentInk} style={{ marginTop: 10 }}>Amount is more than your balance.</Text>
          )}
        </View>
      </Modal>
    </Screen>
  );
}
