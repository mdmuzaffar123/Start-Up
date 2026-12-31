import React, { useEffect, useState } from 'react';
import { View, TextInput, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Button, Row } from '@/components/ui';
import { Agreement } from '@/components/Agreement';
import { SocialButton } from '@/components/SocialButton';
import { useAuth } from '@/store/auth';
import { loginMethods, requestOtp, type Contact, type LoginMethods } from '@/lib/auth';
import { afterLogin, type LoginParams } from '@/lib/afterLogin';
import { socialLogin } from '@/lib/social';
import { ApiError } from '@/lib/client';

const EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i;

function heading({ next, link, joining }: LoginParams, byEmail: boolean) {
  if (link === 'phone') return { title: 'Add your mobile number', why: 'Your professional needs it to reach you. ' };
  if (link === 'email') return { title: 'Add your email', why: 'You can then log in with your email too. ' };
  if (joining) return { title: 'Register as a professional', why: "First, let's check your mobile number. " };
  if (next === 'partner') return { title: 'Professional login', why: 'Use the mobile number you registered with. ' };
  return { title: byEmail ? 'Enter your email' : 'Enter your number', why: '' };
}

export default function Login() {
  const params = useLocalSearchParams<LoginParams>();
  // Customers have to be able to call a professional, so those always use a phone number.
  const phoneOnly = params.next === 'partner' || params.link === 'phone';
  const [byEmail, setByEmail] = useState(params.link === 'email');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [methods, setMethods] = useState<LoginMethods | null>(null);
  const valid = byEmail ? EMAIL.test(email.trim()) : phone.length === 10;
  const { title, why } = heading(params, byEmail);
  const choices = !phoneOnly && !params.link;

  useEffect(() => {
    if (choices) loginMethods().then(setMethods, () => {}); // unreachable: the phone number form says so
  }, [choices]);

  const onSend = async () => {
    const to: Contact = byEmail ? { email: email.trim().toLowerCase() } : { phone: '+91' + phone };
    setBusy(true);
    setError(null);
    try {
      useAuth.getState().setPending(to, await requestOtp(to));
    } catch (e) {
      const unreachable = !(e instanceof ApiError) || e.status === 0;
      if (!unreachable || !__DEV__ || byEmail || params.link) {
        setError((e as Error).message);
        return;
      }
      // Development only: no server running, so carry on with a demo login (any code works).
      useAuth.getState().setPending(to, null);
    } finally {
      setBusy(false);
    }
    router.push({ pathname: '/otp', params });
  };

  const onSocial = async (provider: 'google' | 'apple') => {
    setBusy(true);
    setError(null);
    try {
      const done = await socialLogin(provider);
      if (done) {
        useAuth.getState().setSession(done.token, done.user);
        afterLogin(params);
        return;
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Screen
      bg={C.ground}
      header={<Header title="" step={params.joining ? 'Step 1 of 3' : undefined} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      contentStyle={{ paddingHorizontal: space.screen, flexGrow: 1 }}
    >
      <View style={{ flex: 1, paddingTop: 10 }}>
        <Text variant="h1" style={{ marginBottom: 8 }}>{title}</Text>
        <Text variant="body" color={C.muted} style={{ marginBottom: 24 }}>
          {why}We'll send a 6-digit code {byEmail ? 'to this address' : 'to this number on WhatsApp or by SMS'}.
        </Text>

        <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>{byEmail ? 'Email address' : 'Mobile number'}</Text>
        <Row style={{ borderWidth: 1.5, borderColor: valid ? C.brand : C.border, backgroundColor: C.surface, borderRadius: radius.md, height: 54, paddingHorizontal: 14, gap: 10 }}>
          {byEmail ? (
            <TextInput
              key="email"
              accessibilityLabel="Email address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              placeholder="you@example.com"
              placeholderTextColor={C.faint}
              maxLength={120}
              autoFocus
              style={{ flex: 1, minWidth: 0, fontFamily: 'Inter_600SemiBold', fontSize: 16, color: C.ink }}
            />
          ) : (
            <>
              <Text variant="bodyStrong" style={{ fontSize: 16 }}>🇮🇳 +91</Text>
              <View style={{ width: 1, height: 22, backgroundColor: C.border }} />
              <TextInput
                key="phone"
                accessibilityLabel="Mobile number"
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                keyboardType="number-pad"
                placeholder="98765 43210"
                placeholderTextColor={C.faint}
                autoFocus
                style={{ flex: 1, minWidth: 0, fontFamily: 'Inter_600SemiBold', fontSize: 16, letterSpacing: 1, color: C.ink }}
              />
            </>
          )}
        </Row>

        <Button title={busy ? 'Please wait…' : 'Send code'} full disabled={!valid || busy} style={{ marginTop: 18 }} onPress={onSend} />
        {error ? <Text variant="small" color={C.danger} style={{ marginTop: 10 }}>{error}</Text> : null}

        {choices && methods && (methods.email || methods.google || methods.apple) && (
          <View style={{ gap: 12 }}>
            <Row style={{ gap: 12, marginVertical: 12 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: C.border }} />
              <Text variant="small" color={C.faint}>or</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: C.border }} />
            </Row>
            {methods.email && (
              <SocialButton kind={byEmail ? 'phone' : 'email'} disabled={busy} onPress={() => { setError(null); setByEmail(!byEmail); }} />
            )}
            {methods.google && <SocialButton kind="google" disabled={busy} onPress={() => onSocial('google')} />}
            {methods.apple && <SocialButton kind="apple" disabled={busy} onPress={() => onSocial('apple')} />}
          </View>
        )}

        {choices && !params.next && (
          <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'center', padding: 14, marginTop: 10 }}>
            <Text variant="smallStrong" color={C.brandDark}>Look around first</Text>
          </Pressable>
        )}

        <View style={{ flex: 1, minHeight: 20 }} />
        {!params.link && <Agreement />}
      </View>
    </Screen>
  );
}
