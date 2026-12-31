import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Button, Row } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { ApiError } from '@/lib/client';
import { formatPhone, requestOtp, verifyOtp } from '@/lib/auth';

/** The server's limit between codes. */
const RESEND_SECONDS = 30;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'];

/** Where to go after login. `next` comes from the link that opened the login screen. */
function goOn(next?: string) {
  if (next === 'partner') router.replace('/partner');
  else if (next === 'checkout') router.replace('/checkout');
  else router.replace({ pathname: '/location', params: { next: 'home' } });
}

export default function Otp() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { phone, sent, offline } = useAuth();
  const devCode = sent?.devCode;
  const [otp, setOtp] = useState(devCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = otp.length === 6;
  const [wait, setWait] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const resend = async (useSms = false) => {
    setError(null);
    setWait(RESEND_SECONDS);
    setOtp(''); // the old code stops working
    try {
      const fresh = await requestOtp(phone, useSms);
      useAuth.getState().setPending(phone, fresh);
      setOtp(fresh.devCode ?? '');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't reach Fixora. Check your connection and try again.");
    }
  };

  const display = formatPhone(phone);

  const press = (k: string) => {
    setError(null);
    if (k === '<') setOtp((o) => o.slice(0, -1));
    else if (k && otp.length < 6) setOtp((o) => o + k);
  };

  const onVerify = async () => {
    setError(null);
    if (offline) {
      useAuth.getState().setSession('offline', { id: 0, phone, name: '', email: '', role: 'customer' });
      goOn(next);
      return;
    }
    setBusy(true);
    try {
      const { token, user } = await verifyOtp(phone, otp);
      useAuth.getState().setSession(token, user);
      goOn(next);
    } catch (e) {
      setError((e as Error).message || 'Invalid code');
      setBusy(false);
    }
  };

  return (
    <Screen
      scroll={false}
      bg={C.ground}
      header={<Header title="" step="Step 2 of 2" />}
      footer={
        <View>
          <Button title={busy ? 'Verifying…' : 'Verify & continue'} full disabled={!full || busy} onPress={onVerify} />
          <Text variant="caption" center color={C.faint} style={{ marginTop: 14 }}>
            By continuing you agree to Fixora's Terms and Privacy Policy.
          </Text>
        </View>
      }
    >
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.screen, paddingTop: 10 }}>
          <Text variant="h1" style={{ marginBottom: 8 }}>Verify your number</Text>
          <Text variant="body" color={C.muted}>
            {sent?.channel === 'whatsapp' ? 'We sent a 6-digit code on WhatsApp to ' : sent?.channel === 'sms' ? 'We sent a 6-digit code by SMS to ' : 'Enter the 6-digit code for '}
            <Text variant="bodyStrong">{display}</Text> ·{' '}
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
            Dev mode — your code is <Text variant="smallStrong" color={C.brandDark}>{devCode}</Text>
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
