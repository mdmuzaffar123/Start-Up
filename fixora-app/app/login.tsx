import React, { useState } from 'react';
import { View, TextInput, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Button, Row } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { requestOtp } from '@/lib/auth';
import { ApiError } from '@/lib/client';

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = phone.replace(/\D/g, '').length === 10;

  const onSend = async () => {
    const e164 = '+91' + phone.replace(/\D/g, '');
    setBusy(true);
    setError(null);
    try {
      const { devCode } = await requestOtp(e164);
      useAuth.getState().setPending(e164, devCode, false);
    } catch (e) {
      const refused = e instanceof ApiError;
      if (refused || !__DEV__) {
        setError(refused ? e.message : "Couldn't reach Fixora. Check your connection and try again.");
        return;
      }
      // Development only: no server running, so carry on with a demo login (any code works).
      useAuth.getState().setPending(e164, null, true);
    } finally {
      setBusy(false);
    }
    router.push({ pathname: '/otp', params: { next } });
  };

  return (
    <Screen
      scroll={false}
      bg={C.ground}
      header={<Header title="" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      contentStyle={{ paddingHorizontal: space.screen }}
    >
      <View style={{ flex: 1, paddingTop: 10 }}>
        <Text variant="h1" style={{ marginBottom: 8 }}>Enter your number</Text>
        <Text variant="body" color={C.muted} style={{ marginBottom: 24 }}>
          We'll text a 6-digit code to verify it. Standard SMS rates may apply.
        </Text>

        <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>Mobile number</Text>
        <Row style={{ borderWidth: 1.5, borderColor: valid ? C.brand : C.border, backgroundColor: C.surface, borderRadius: radius.md, height: 54, paddingHorizontal: 14, gap: 10 }}>
          <Text variant="bodyStrong" style={{ fontSize: 16 }}>🇮🇳 +91</Text>
          <View style={{ width: 1, height: 22, backgroundColor: C.border }} />
          <TextInput
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, '').slice(0, 10))}
            keyboardType="number-pad"
            placeholder="98765 43210"
            placeholderTextColor={C.faint}
            autoFocus
            style={{ flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 16, letterSpacing: 1, color: C.ink }}
          />
        </Row>

        <Button title={busy ? 'Sending…' : 'Send OTP'} full disabled={!valid || busy} style={{ marginTop: 18 }} onPress={onSend} />
        {error ? <Text variant="small" color={C.danger} style={{ marginTop: 10 }}>{error}</Text> : null}

        <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'center', padding: 14, marginTop: 10 }}>
          <Text variant="smallStrong" color={C.brandDark}>Look around first</Text>
        </Pressable>

        <View style={{ flex: 1 }} />
        <Text variant="caption" center color={C.faint} style={{ marginBottom: 8 }}>
          By continuing you agree to Fixora's Terms and Privacy Policy.
        </Text>
      </View>
    </Screen>
  );
}
