import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Button, Row } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { contactText, linkContact, requestOtp, verifyOtp } from '@/lib/auth';
import { ApiError } from '@/lib/client';
import { afterLogin, type LoginParams } from '@/lib/afterLogin';
import { Agreement } from '@/components/Agreement';

/** The server's limit between codes. */
const RESEND_SECONDS = 30;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'];

const SENT = { whatsapp: 'We sent a 6-digit code on WhatsApp to ', sms: 'We sent a 6-digit code by SMS to ', email: 'We emailed a 6-digit code to ', screen: 'Enter the 6-digit code for ' };

export default function Otp() {
  const params = useLocalSearchParams<LoginParams>();
  const { to, sent, offline } = useAuth();
  const devCode = sent?.devCode;
  const [otp, setOtp] = useState(devCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState(false); // this number or email has its own account: the code can't be used again
  const full = otp.length === 6;
  const [wait, setWait] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const resend = async (useSms = false) => {
    setError(null);
    setTaken(false);
    setWait(RESEND_SECONDS);
    setOtp(''); // the old code stops working
    try {
      const fresh = await requestOtp(to!, useSms);
      useAuth.getState().setPending(to!, fresh);
      setOtp(fresh.devCode ?? '');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const press = (k: string) => {
    if (taken) return;
    setError(null);
    if (k === '<') setOtp((o) => o.slice(0, -1));
    else if (k && otp.length < 6) setOtp((o) => o + k);
  };

  const onVerify = async () => {
    setError(null);
    if (offline) {
      const phone = 'phone' in to! ? to.phone : '';
      useAuth.getState().setSession('offline', { id: 0, phone, login_email: '', name: '', email: '', role: 'customer' });
      afterLogin(params);
      return;
    }
    setBusy(true);
    try {
      const { token: current, setSession } = useAuth.getState();
      if (params.link) setSession(current!, await linkContact(current!, to!, otp));
      else {
        const { token, user } = await verifyOtp(to!, otp);
        setSession(token, user);
      }
      afterLogin(params);
    } catch (e) {
      setError((e as Error).message || 'Invalid code');
      setTaken(e instanceof ApiError && e.status === 409);
      setBusy(false);
    }
  };

  if (!to) return <Redirect href="/login" />;

  return (
    <Screen
      scroll={false}
      bg={C.ground}
      header={<Header title="" step={params.joining ? 'Step 2 of 3' : undefined} />}
      footer={
        <View>
          {taken ? (
            <Button title={'phone' in to ? 'Use a different number' : 'Use a different email'} full onPress={() => router.back()} />
          ) : (
            <Button title={busy ? 'Verifying…' : 'Verify & continue'} full disabled={!full || busy} onPress={onVerify} />
          )}
          {!params.link && <View style={{ marginTop: 14 }}><Agreement /></View>}
        </View>
      }
    >
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.screen, paddingTop: 10 }}>
          <Text variant="h1" style={{ marginBottom: 8 }}>{'phone' in to ? 'Verify your number' : 'Check your email'}</Text>
          <Text variant="body" color={C.muted}>
            {SENT[sent?.channel ?? 'screen']}
            <Text variant="bodyStrong">{contactText(to)}</Text> ·{' '}
            <Text variant="bodyStrong" color={C.brandDark} onPress={() => router.back()}>Change</Text>
          </Text>
        </View>

        <Row style={{ paddingHorizontal: space.screen, paddingTop: 24, gap: 9 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const active = otp.length === i;
            return (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 56,
                  borderRadius: radius.md,
                  backgroundColor: C.surface,
                  borderWidth: 1.5,
                  borderColor: active ? C.brand : otp[i] ? C.brandEdge : C.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: C.ink }}>{otp[i] ?? ''}</Text>
              </View>
            );
          })}
        </Row>

        {!offline && (
          <Pressable accessibilityRole="button" disabled={wait > 0} onPress={() => resend()} style={{ alignSelf: 'flex-start', paddingHorizontal: space.screen, paddingTop: 14 }}>
            <Text variant={wait > 0 ? 'small' : 'smallStrong'} color={wait > 0 ? C.muted : C.brandDark}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</Text>
          </Pressable>
        )}
        {!!sent?.canUseSms && wait <= 0 && (
          <Pressable accessibilityRole="button" onPress={() => resend(true)} style={{ alignSelf: 'flex-start', paddingHorizontal: space.screen, paddingTop: 14 }}>
            <Text variant="smallStrong" color={C.brandDark}>Get it by SMS instead</Text>
          </Pressable>
        )}

        {error ? (
          <Text variant="small" color={C.danger} style={{ paddingHorizontal: space.screen, paddingTop: 10 }}>{error}</Text>
        ) : devCode ? (
          <Text variant="small" color={C.muted} style={{ paddingHorizontal: space.screen, paddingTop: 10 }}>
            Test mode: your code is <Text variant="smallStrong" color={C.brandDark}>{devCode}</Text>
          </Text>
        ) : offline ? (
          <Text variant="small" color={C.muted} style={{ paddingHorizontal: space.screen, paddingTop: 10 }}>
            Offline demo — enter any 6 digits.
          </Text>
        ) : null}

        <View style={{ flex: 1 }} />

        <View style={{ backgroundColor: '#E8EBE6', paddingHorizontal: space.lg, paddingTop: 12, paddingBottom: 20, flexDirection: 'row', flexWrap: 'wrap' }}>
          {KEYS.map((k, idx) => (
            <View key={idx} style={{ width: '33.33%', padding: 4 }}>
              {k === '' ? (
                <View style={{ height: 52 }} />
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={k === '<' ? 'Delete last digit' : `Digit ${k}`}
                  onPress={() => press(k)}
                  style={({ pressed }) => ({
                    height: 52,
                    borderRadius: radius.md,
                    backgroundColor: pressed ? '#ECEFEA' : C.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  })}
                >
                  <Text style={{ fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 21, color: C.ink }}>{k}</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}
