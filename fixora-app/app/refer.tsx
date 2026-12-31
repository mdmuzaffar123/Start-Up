import React, { useState } from 'react';
import { View, Pressable, Share, Linking } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Field } from '@/components/Field';
import { isLoggedIn } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';
import { inr } from '@/lib/money';
import { notify } from '@/lib/dialog';

const steps = [
  { n: '1', title: 'Share your code', desc: 'Send it to friends and neighbours.' },
  { n: '2', title: 'They enter it and book', desc: 'Before their first visit is finished.' },
  { n: '3', title: 'You both earn', desc: 'The reward reaches both wallets once their first visit is done.' },
];

export default function Refer() {
  useAccountRefresh();
  const { account, error } = useAccount();
  if (!account) {
    return (
      <Screen edges={['top']} header={<Header title="Refer & Earn" />} contentStyle={{ padding: space.xxl, paddingTop: 60, gap: 16 }}>
        <Text variant="body" center color={C.muted}>{isLoggedIn() ? error ?? 'Loading your code…' : 'Log in to get your own referral code.'}</Text>
        {!isLoggedIn() && <Button title="Log in" onPress={() => router.push('/login')} />}
      </Screen>
    );
  }
  const { code, reward, joined, earned, canEnterCode } = account.referral;
  const message =
    `Try Fixora for home services. Enter my code ${code} under Account > Refer & earn, ` +
    `and we both get ${inr(reward)} in our Fixora wallet after your first visit.`;
  const systemShare = () => Share.share({ message }).catch(() => {});
  const shareVia = (url: string) => Linking.openURL(url).catch(systemShare);

  return (
    <Screen
      edges={['top']}
      header={<Header title="Refer & Earn" />}
      footer={<Button title="Share your code" full left={<Icon name="share" size={17} color={C.surface} />} onPress={systemShare} />}
    >
      {/* Hero */}
      <View style={{ backgroundColor: C.brandDark, paddingHorizontal: space.screen, paddingTop: 20, paddingBottom: 26, alignItems: 'center' }}>
        <View style={{ width: 64, height: 64, borderRadius: radius.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          <Icon name="gift" size={32} color={C.surface} />
        </View>
        <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: C.brandMint }}>You earn</Text>
        <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 44, lineHeight: 52, color: C.surface, letterSpacing: -1, marginTop: 2 }}>{inr(reward)}</Text>
        <Text variant="small" center color={C.onDark} style={{ marginTop: 6 }}>
          when a friend finishes their first visit, and they get {inr(reward)} too.
        </Text>
      </View>

      {/* Earnings so far */}
      <Row style={{ marginHorizontal: space.lg, marginTop: -16, marginBottom: 16, backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, paddingVertical: 14 }}>
        {[
          { v: inr(earned), l: 'Earned so far' },
          { v: String(joined), l: joined === 1 ? 'Friend joined' : 'Friends joined' },
        ].map((s, i) => (
          <View key={s.l} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i === 0 ? 0 : 1, borderColor: C.hairline }}>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 19, color: C.ink }}>{s.v}</Text>
            <Text variant="caption" color={C.muted} style={{ marginTop: 3 }}>{s.l}</Text>
          </View>
        ))}
      </Row>

      {/* Referral code */}
      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 16 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 10 }}>Your referral code</Text>
        <Row style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.brandEdge, backgroundColor: C.brandTint, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 13 }}>
          <Text style={{ flex: 1, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, letterSpacing: 2, color: C.ink }}>{code}</Text>
          <Pressable onPress={systemShare} accessibilityLabel="Share code"><Row style={{ gap: 6 }}><Icon name="share" size={16} color={C.brandDark} /><Text variant="smallStrong" color={C.brandDark}>Share</Text></Row></Pressable>
        </Row>
      </Card>

      {canEnterCode && <EnterCode reward={reward} />}

      {/* Share apps */}
      <View style={{ paddingHorizontal: space.lg, marginBottom: 8 }}>
        <Text variant="h3" style={{ marginBottom: 14 }}>Share via</Text>
        <Row style={{ justifyContent: 'space-between' }}>
          <AppBtn label="WhatsApp" onPress={() => shareVia(`whatsapp://send?text=${encodeURIComponent(message)}`)}><WhatsApp /></AppBtn>
          <AppBtn label="SMS" onPress={() => shareVia(`sms:?body=${encodeURIComponent(message)}`)}><Sms /></AppBtn>
          <AppBtn label="Instagram" onPress={() => shareVia('instagram://app')}><Instagram /></AppBtn>
          <AppBtn label="Snapchat" onPress={() => shareVia('snapchat://')}><Snapchat /></AppBtn>
          <AppBtn label="Facebook" onPress={() => shareVia('fb://')}><Facebook /></AppBtn>
        </Row>
        <Pressable onPress={systemShare} style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: radius.md, borderWidth: 1.5, borderColor: C.borderStrong }}>
          <Icon name="share" size={16} color={C.ink} />
          <Text variant="bodyStrong">More sharing options</Text>
        </Pressable>
      </View>

      {/* How it works */}
      <Card raised style={{ margin: space.lg }}>
        <Text variant="h3" style={{ marginBottom: 16 }}>How it works</Text>
        {steps.map((s, i) => (
          <Row key={s.n} style={{ gap: 13, alignItems: 'flex-start' }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: radius.pill, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: C.brandDark }}>{s.n}</Text>
              </View>
              {i < steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 22, backgroundColor: C.brandEdge, marginVertical: 4 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 14 : 0 }}>
              <Text variant="bodyStrong">{s.title}</Text>
              <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{s.desc}</Text>
            </View>
          </Row>
        ))}
        <View style={{ marginTop: 14, backgroundColor: C.sunken, borderRadius: radius.md, padding: 12 }}>
          <Text variant="caption" color={C.muted}>
            Rewards arrive in both wallets when your friend's first visit is completed. They can be spent on Fixora.
          </Text>
        </View>
      </Card>
    </Screen>
  );
}

function EnterCode({ reward }: { reward: number }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const use = async () => {
    setBusy(true);
    try {
      await useAccount.getState().enterReferral(code.trim());
      notify('Code added', `You and your friend each get ${inr(reward)} after your first visit.`);
    } catch (e) {
      notify("Couldn't use that code", (e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Card raised style={{ marginHorizontal: space.lg, marginBottom: 16 }}>
      <Field label="Have a friend's code?" value={code} onChange={setCode} placeholder="FIXAB234" autoCapitalize="characters" autoCorrect={false} maxLength={12} last />
      <Button title={busy ? 'Checking…' : 'Use code'} kind="secondary" full disabled={busy || code.trim().length < 4} style={{ marginTop: 12, minHeight: 44 }} onPress={use} />
    </Card>
  );
}

function AppBtn({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityLabel={`Share on ${label}`} onPress={onPress} style={{ alignItems: 'center', gap: 7, width: 60 }}>
      <View style={{ width: 54, height: 54, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }}>
        {children}
      </View>
      <Text variant="caption" color={C.ink2} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/* --- Brand logos (simplified, recognizable) --- */
function WhatsApp() {
  return (
    <Svg width={54} height={54} viewBox="0 0 48 48">
      <Path fill="#25D366" d="M24 4C13 4 4 13 4 24c0 3.8 1 7.3 2.9 10.4L4 44l9.9-2.8C16.9 43 20.4 44 24 44c11 0 20-9 20-20S35 4 24 4z" />
      <Path fill="#fff" d="M18.5 13.8c-.4-1-.8-1-1.2-1h-1c-.4 0-1 .1-1.5.7-.5.6-2 1.9-2 4.7s2 5.5 2.3 5.9c.3.4 4 6.4 9.9 8.7 4.9 1.9 5.9 1.5 7 1.4 1.1-.1 3.4-1.4 3.9-2.8.5-1.4.5-2.5.3-2.8-.1-.2-.5-.4-1.1-.7-.6-.3-3.4-1.7-3.9-1.9-.5-.2-.9-.3-1.3.3-.4.5-1.5 1.8-1.8 2.2-.3.4-.7.4-1.2.1-.6-.3-2.5-.9-4.7-2.9-1.7-1.5-2.9-3.4-3.3-4-.3-.6 0-.9.3-1.1.3-.3.6-.7.8-1 .3-.4.4-.6.6-1 .2-.4.1-.7 0-1-.2-.3-1.3-3.2-1.8-4.4z" />
    </Svg>
  );
}
function Sms() {
  return (
    <Svg width={54} height={54} viewBox="0 0 48 48">
      <Path fill="#2DBE60" d="M24 7C13.5 7 5 14 5 22.5c0 4.5 2.4 8.5 6.2 11.2-.3 2.5-1.3 4.7-2.8 6.5 3.2-.5 5.6-1.7 7.4-3 2.5 1 5.3 1.5 8.2 1.5 10.5 0 19-7 19-15.7S34.5 7 24 7z" />
      <Circle cx="17" cy="22.5" r="2.2" fill="#fff" /><Circle cx="24" cy="22.5" r="2.2" fill="#fff" /><Circle cx="31" cy="22.5" r="2.2" fill="#fff" />
    </Svg>
  );
}
function Instagram() {
  return (
    <Svg width={54} height={54} viewBox="0 0 48 48">
      <Rect x="7" y="7" width="34" height="34" rx="10" fill="#E1306C" />
      <Circle cx="24" cy="24" r="8" fill="none" stroke="#fff" strokeWidth={3} />
      <Circle cx="33" cy="15" r="2.2" fill="#fff" />
    </Svg>
  );
}
function Snapchat() {
  return (
    <Svg width={54} height={54} viewBox="0 0 48 48">
      <Rect x="7" y="7" width="34" height="34" rx="10" fill="#FFFC00" />
      <Path fill="#fff" stroke="#111" strokeWidth={0.6} d="M24 13.5c3.1 0 4.9 2.3 5 5.1.1 1 0 2 .3 2.6.4.5 1.3.3 1.8.6.4.5-.4 1.1-1.6 1.5 0 0 .9 2.3 2.9 3.1.6.2.4 1-.3 1.2-.5.1-1.4.1-1.8.7-.2.4 0 .9-.6 1-.8.1-1.5-.5-2.5-.3-.8.2-1.5 1.2-3.2 1.2s-2.4-1-3.2-1.2c-1-.2-1.7.4-2.5.3-.6-.1-.4-.6-.6-1-.4-.6-1.3-.6-1.8-.7-.7-.2-.9-1-.3-1.2 2-.8 2.9-3.1 2.9-3.1-1.2-.4-2-1-1.6-1.5.5-.3 1.4-.1 1.8-.6.3-.6.2-1.6.3-2.6.1-2.8 1.9-5.1 5-5.1z" />
    </Svg>
  );
}
function Facebook() {
  return (
    <Svg width={54} height={54} viewBox="0 0 48 48">
      <Circle cx="24" cy="24" r="18" fill="#1877F2" />
      <Path fill="#fff" d="M27 24h3l.6-4H27v-2.4c0-1.1.3-1.9 1.9-1.9H31V12.2c-.4-.1-1.7-.2-3.1-.2-3.1 0-5.2 1.9-5.2 5.3V20h-3.4v4H23v11.8c.7.1 1.3.2 2 .2s1.3-.1 2-.2V24z" />
    </Svg>
  );
}
