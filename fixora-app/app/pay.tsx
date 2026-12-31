import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform } from 'react-native';
import { Redirect, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { color as C, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Button } from '@/components/ui';
import { checkPayment, refreshMoney, usePending } from '@/store/payment';
import { useAccount } from '@/store/account';
import { inr } from '@/lib/money';

const CHECK_MS = 3000;

/** Opens the payment page and waits until the server confirms the money arrived. */
export default function Pay() {
  const pending = usePending((s) => s.pending);
  const testMode = useAccount((s) => s.account?.testPayments);
  const [problem, setProblem] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const ref = pending?.payment.ref;
  const url = pending?.payment.url;

  const open = useCallback(() => {
    if (!url) return;
    if (Platform.OS === 'web') Linking.openURL(url);
    else WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
  }, [url]);

  // A browser only allows new tabs from a tap, so there the customer presses the button.
  useEffect(() => { if (Platform.OS !== 'web') open(); }, [open]);

  useEffect(() => {
    if (!ref) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const { status } = await checkPayment(ref);
        if (stop) return;
        setProblem(null);
        if (status === 'paid') {
          if (Platform.OS === 'ios') WebBrowser.dismissBrowser();
          await refreshMoney();
          const then = usePending.getState().pending?.then;
          if (stop || !then) return;
          if (then !== 'back') router.replace(then);
          else if (router.canGoBack()) router.back();
          else router.replace('/(tabs)');
          return;
        }
        if (status !== 'created') {
          setEnded(true);
          setProblem(
            status === 'expired'
              ? 'This payment page has expired. You have not been charged.'
              : 'This was already paid or cancelled, so we are returning this payment to you.'
          );
          return;
        }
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
  }, [ref]);

  if (!pending) return <Redirect href="/(tabs)" />;

  const isBooking = pending.purpose === 'booking';
  const leave = () => {
    refreshMoney();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  return (
    <Screen
      edges={['top']}
      footer={<Button title={isBooking ? (ended ? 'See my booking' : 'Pay later instead') : ended ? 'Go back' : 'Cancel'} kind="secondary" full onPress={leave} />}
      contentStyle={{ padding: space.xxl, paddingTop: 90, alignItems: 'center', gap: 14 }}
    >
      {!ended && <ActivityIndicator size="large" color={C.brand} />}
      <Text variant="h1" center>{ended ? 'Payment not completed' : `Pay ${inr(pending.payment.amount)}`}</Text>
      {!ended && (
        <Text variant="body" center color={C.muted}>Finish on the secure payment page. This screen updates by itself.</Text>
      )}
      {testMode && !ended && <Text variant="small" center color={C.warnInk} style={{ backgroundColor: C.warnSoft, padding: 10, borderRadius: 10 }}>Test mode: no real money is taken.</Text>}
      {!!problem && <Text variant="small" center color={C.danger}>{problem}</Text>}
      {!ended && <Button title="Open the payment page" onPress={open} />}
    </Screen>
  );
}
