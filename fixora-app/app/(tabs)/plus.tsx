import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { isLoggedIn } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';
import { useCatalog } from '@/store/catalog';
import { pay } from '@/store/payment';
import { notify } from '@/lib/dialog';
import { formatMoment } from '@/lib/slots';
import { inr } from '@/lib/money';

const planName = (days: number) => (days > 300 ? '12 months' : '3 months');

export default function Plus() {
  useAccountRefresh();
  const account = useAccount((s) => s.account);
  const [planId, setPlanId] = useState<'3m' | '12m'>('12m');
  const [busy, setBusy] = useState(false);
  const rules = useCatalog((s) => s.rules);
  const plans = account?.plusPlans ?? rules.plusPlans;
  const benefits = [
    { title: `${rules.plusPercent}% off all services`, desc: `On top of coupons, up to ${inr(rules.plusMax)} per booking.` },
  ];
  if (rules.visitFee) benefits.unshift({ title: 'No visit fee, ever', desc: `The ${inr(rules.visitFee)} visit & convenience fee is waived on every booking.` });
  const plan = plans.find((p) => p.id === planId)!;
  const fromWallet = (account?.wallet ?? 0) >= plan.price;
  const canBuy = !account || account.onlinePayments || fromWallet;

  const join = async () => {
    if (!isLoggedIn()) {
      router.push('/login');
      return;
    }
    setBusy(true);
    try {
      await pay({ purpose: 'plus', plan: plan.id, method: fromWallet ? 'wallet' : 'online' });
    } catch (e) {
      notify("Couldn't join Plus", (e as Error).message);
    }
    setBusy(false);
  };
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.dark }}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: space.screen, paddingTop: 10, paddingBottom: 26 }}>
          <Row style={{ gap: 9, marginBottom: 14 }}>
            <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="star" size={16} color={C.surface} filled />
            </View>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 17, color: C.surface }}>Fixora Plus</Text>
          </Row>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 31, lineHeight: 34, color: C.surface, letterSpacing: -0.8 }}>
            Pay once.{'\n'}Save on every fix.
          </Text>
          <Text variant="body" color={C.onDark} style={{ marginTop: 10 }}>
            {account?.plusUntil
              ? `You're a member until ${formatMoment(account.plusUntil).split(',')[0]}. Buying again adds to it.`
              : `${rules.visitFee ? 'No visit fee and ' : ''}${rules.plusPercent}% off, on every booking.`}
          </Text>
        </View>

        <View style={{ paddingHorizontal: space.screen }}>
          <Row style={{ gap: 10, marginBottom: 18 }}>
            {plans.map((p) => (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ checked: planId === p.id }} onPress={() => setPlanId(p.id)} style={{ flex: 1, borderWidth: 1.5, borderColor: planId === p.id ? C.accent : C.dark3, backgroundColor: planId === p.id ? '#241C17' : C.dark2, borderRadius: radius.card, padding: 14 }}>
                <Text variant="small" color={C.onDark}>{planName(p.days)}</Text>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 21, color: C.surface, marginTop: 4 }}>{inr(p.price)}</Text>
                <Text variant="caption" color={C.onDark} style={{ marginTop: 3 }}>{inr(p.price / (p.days / 30.4))} / month</Text>
              </Pressable>
            ))}
          </Row>

          <View style={{ backgroundColor: C.dark2, borderRadius: radius.sheet, padding: 18, marginBottom: 18 }}>
            <Text variant="h3" color={C.surface} style={{ marginBottom: 16 }}>What you get</Text>
            {benefits.map((b) => (
              <Row key={b.title} style={{ alignItems: 'flex-start', gap: 12, marginBottom: 15 }}>
                <Icon name="check" size={19} color={C.brand} filled />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" color={C.surface}>{b.title}</Text>
                  <Text variant="small" color="#A7AFA7" style={{ marginTop: 3 }}>{b.desc}</Text>
                </View>
              </Row>
            ))}
          </View>

        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      <View style={{ backgroundColor: C.dark2, borderTopWidth: 1, borderColor: C.dark3, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 14) }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: C.surface }}>{inr(plan.price)} / {planName(plan.days)}</Text>
          <Text variant="caption" color="#A7AFA7">{!canBuy ? 'Not on sale yet' : fromWallet ? 'Paid from your wallet · never renews by itself' : 'One payment · never renews by itself'}</Text>
        </View>
        <Button title={busy ? 'Please wait…' : account?.plusUntil ? 'Extend' : 'Join Plus'} kind="accent" disabled={busy || !canBuy} onPress={join} />
      </View>
    </SafeAreaView>
  );
}
