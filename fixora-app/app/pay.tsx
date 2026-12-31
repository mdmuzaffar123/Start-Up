import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, Easing, Pressable, View, useWindowDimensions } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Button, Row } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { PayPage } from '@/components/PayPage';
import { SuccessTick } from '@/components/SuccessTick';
import { checkPayment, refreshMoney, usePending, type Payment } from '@/store/payment';
import { inr } from '@/lib/money';

const CHECK_MS = 3000;
const SUCCESS_MS = 2000;

const WAYS: { id: string; name: string; desc: string; icon: IconName }[] = [
  { id: 'upi', name: 'UPI', desc: 'Any UPI app', icon: 'rupee' },
  { id: 'card', name: 'Card', desc: 'Debit or credit', icon: 'card' },
  { id: 'bank', name: 'Net banking', desc: 'All major banks', icon: 'bank' },
];

type Stage = 'paying' | 'confirming' | 'paid' | 'failed';

/** The payment sheet. It lies over the screen that asked for the money, which never goes away. */
export default function Pay() {
  const pending = usePending((s) => s.pending);
  if (!pending) return <Redirect href="/(tabs)" />;
  return <Sheet {...pending} />;
}

type Pending = NonNullable<ReturnType<typeof usePending.getState>['pending']>;

function Sheet({ payment, what, close }: Pending) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [stage, setStage] = useState<Stage>(payment.status === 'paid' ? 'paid' : 'paying');
  const [problem, setProblem] = useState<string | null>(null);
  const demo = payment.provider === 'demo';

  // --- Coming and going

  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(slide, { toValue: 1, friction: 11, tension: 70, useNativeDriver: true }).start();
  }, [slide]);

  const paid = useRef(payment.status === 'paid');
  const closing = useRef(false);
  const leave = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(slide, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    });
  }, [slide]);

  // However it closes, whoever asked for the payment gets an answer, once this screen is gone.
  useEffect(() => () => {
    usePending.setState({ pending: null });
    // They may have paid just before closing the page.
    if (!paid.current && !demo) checkPayment(payment.ref).then(refreshMoney, () => {});
    close(paid.current);
  }, [close, demo, payment.ref]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stage !== 'confirming') leave();
      return true;
    });
    return () => sub.remove();
  }, [stage, leave]);

  // --- Paying

  const settled = useCallback(async ({ status }: Payment) => {
    if (status === 'created') return false;
    if (status === 'paid') {
      paid.current = true;
      setStage('paid');
      await refreshMoney();
    } else {
      setProblem(status === 'expired' ? 'This payment took too long and has expired. You have not been charged.' : 'This was already paid or cancelled, so we are returning this payment to you.');
      setStage('failed');
    }
    return true;
  }, []);

  // Razorpay's page: ask our server whether the money has arrived. It never takes the page's word for it.
  useEffect(() => {
    if (demo || stage !== 'paying') return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const now = await checkPayment(payment.ref);
        if (stop) return;
        setProblem(null);
        if (await settled(now)) return;
      } catch (e) {
        if (!stop) setProblem((e as Error).message);
      }
      if (!stop) timer = setTimeout(check, CHECK_MS);
    };
    timer = setTimeout(check, CHECK_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [demo, stage, payment.ref, settled]);

  const payDemo = async () => {
    setStage('confirming');
    setProblem(null);
    try {
      await Promise.all([fetch(payment.url, { method: 'POST' }), new Promise((r) => setTimeout(r, 1500))]);
      if (await settled(await checkPayment(payment.ref))) return;
      setProblem("The payment didn't go through. Please try again.");
    } catch {
      setProblem("Couldn't reach Fixora. Check your connection and try again.");
    }
    setStage('paying');
  };

  useEffect(() => {
    if (stage !== 'paid') return;
    const id = setTimeout(leave, SUCCESS_MS);
    return () => clearTimeout(id);
  }, [stage, leave]);

  const label = { booking: 'Your booking', tip: 'Tip for your professional', topup: 'Money for your wallet', plus: 'Fixora Plus', gift: 'Gift card', settle: "Fixora's share" }[what.purpose];
  const done = { booking: 'Your booking is paid.', tip: 'All of it goes to your professional.', topup: "It's in your wallet.", plus: "You're a Plus member now.", gift: 'Your gift card is ready to share.', settle: 'Your balance is up to date.' }[what.purpose];

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(18,22,20,0.55)', opacity: slide }}>
        <Pressable accessibilityLabel="Close payment" disabled={stage === 'confirming'} style={{ flex: 1 }} onPress={leave} />
      </Animated.View>

      <Animated.View
        accessibilityViewIsModal
        style={{
          backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden',
          height: !demo && stage === 'paying' ? height * 0.86 : undefined,
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
        }}
      >
        {stage === 'paying' && (
          <Row style={{ backgroundColor: C.brandDark, paddingHorizontal: space.screen, paddingVertical: 18, gap: 13 }}>
            <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="wrench" size={21} color={C.surface} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="small" color={C.brandMint}>{label}</Text>
              <Text variant="priceLg" color={C.surface} style={{ fontSize: 25, lineHeight: 30 }}>{inr(payment.amount)}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={leave} hitSlop={10} style={{ width: 36, height: 36, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="cross" size={17} color={C.surface} />
            </Pressable>
          </Row>
        )}

        {stage === 'paying' && !!problem && (
          <Text variant="small" color={C.danger} style={{ backgroundColor: C.dangerSoft, paddingHorizontal: space.screen, paddingVertical: 11 }}>{problem}</Text>
        )}

        {stage === 'paying' && !demo && <PayPage url={payment.url} />}
        {stage === 'paying' && demo && <DemoForm amount={payment.amount} onPay={payDemo} bottom={insets.bottom} />}

        {stage === 'confirming' && (
          <Middle bottom={insets.bottom}>
            <View style={{ width: 84, height: 84, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size={62} color={C.brand} /></View>
            <Text variant="h2" center>Confirming {inr(payment.amount)}</Text>
            <Text variant="body" center color={C.muted}>Please keep the app open.</Text>
          </Middle>
        )}

        {stage === 'paid' && (
          <Middle bottom={insets.bottom}>
            <SuccessTick />
            <Rise>
              <Text variant="priceLg" center>{inr(payment.amount)}</Text>
              <Text variant="h3" center color={C.success} style={{ marginTop: 6 }}>{payment.provider === 'wallet' ? 'Paid from your wallet' : 'Payment successful'}</Text>
              <Text variant="body" center color={C.muted} style={{ marginTop: 6 }}>{done}{demo ? ' (Test: no real money was taken.)' : ''}</Text>
            </Rise>
          </Middle>
        )}

        {stage === 'failed' && (
          <Middle bottom={insets.bottom}>
            <View style={{ width: 84, height: 84, borderRadius: radius.pill, backgroundColor: C.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="cross" size={38} color={C.danger} strokeWidth={2.4} />
            </View>
            <Text variant="h2" center>Payment not completed</Text>
            <Text variant="body" center color={C.muted}>{problem}</Text>
            <Button title="Close" kind="secondary" full onPress={leave} />
          </Middle>
        )}
      </Animated.View>
    </View>
  );
}

function Middle({ children, bottom }: { children: React.ReactNode; bottom: number }) {
  return <View style={{ alignItems: 'center', gap: 18, paddingHorizontal: space.xxl, paddingTop: 58, paddingBottom: bottom + 52, minHeight: 330 }}>{children}</View>;
}

/** Fades its content up into place. */
function Rise({ children }: { children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 380, delay: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a]);
  return <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>;
}

/** Development only: stands in for Razorpay's page. It asks for no card or UPI details, so none can be typed in. */
function DemoForm({ amount, onPay, bottom }: { amount: number; onPay: () => void; bottom: number }) {
  const [way, setWay] = useState('upi');
  return (
    <View style={{ padding: space.screen, paddingBottom: Math.max(bottom, 14) + 8 }}>
      <Text variant="h3" style={{ marginBottom: 12 }}>Pay with</Text>
      {WAYS.map((w) => {
        const on = way === w.id;
        return (
          <Pressable key={w.id} accessibilityRole="radio" accessibilityLabel={w.name} accessibilityState={{ checked: on }} onPress={() => setWay(w.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: on ? C.brandTint : C.surface, borderRadius: radius.card, padding: 13, marginBottom: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: on ? C.brandSoft : C.sunken, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={w.icon} size={20} color={on ? C.brand : C.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{w.name}</Text>
              <Text variant="small" color={C.muted}>{w.desc}</Text>
            </View>
            <View style={{ width: 21, height: 21, borderRadius: radius.pill, borderWidth: on ? 6.5 : 2, borderColor: on ? C.brand : '#C3CAC3' }} />
          </Pressable>
        );
      })}
      <Button title={`Pay ${inr(amount)}`} full left={<Icon name="lock" size={16} color={C.surface} />} style={{ marginTop: 8 }} onPress={onPay} />
      <Text variant="caption" center color={C.muted} style={{ marginTop: 12 }}>Test mode: no real money is taken.</Text>
    </View>
  );
}
