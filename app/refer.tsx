import React from 'react';
import { View, Pressable, Share, Linking } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';

const CODE = 'AARAV150';
const LINK = 'https://fixora.app/r/AARAV150';
const MESSAGE =
  `Get ₹150 off your first home service on Fixora with my code ${CODE}. ` +
  `Verified pros, upfront prices, 30-day guarantee. Download: ${LINK}`;

async function systemShare() {
  try {
    await Share.share({ message: MESSAGE });
  } catch {}
}

async function shareVia(url: string) {
  try {
    const ok = await Linking.canOpenURL(url);
    if (ok) await Linking.openURL(url);
    else await systemShare();
  } catch {
    await systemShare();
  }
}

const steps = [
  { n: '1', title: 'Share your link', desc: 'Send your code to friends and neighbours.' },
  { n: '2', title: 'They book their first service', desc: 'Your friend gets ₹150 off their first booking.' },
  { n: '3', title: 'You both earn', desc: 'You get ₹150 in your wallet once their first job is done.' },
];

export default function Refer() {
  return (
    <Screen
      edges={['top']}
      header={<Header title="Refer & Earn" />}
      footer={<Button title="Share your link" full left={<Icon name="share" size={17} color={C.surface} />} onPress={systemShare} />}
    >
      {/* Hero */}
      <View style={{ backgroundColor: C.brandDark, paddingHorizontal: space.screen, paddingTop: 20, paddingBottom: 26, alignItems: 'center' }}>
        <View style={{ width: 64, height: 64, borderRadius: radius.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          <Icon name="gift" size={32} color={C.surface} />
        </View>
        <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: C.brandMint }}>You earn</Text>
        <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 44, color: C.surface, letterSpacing: -1, marginTop: 2 }}>₹150</Text>
        <Text variant="small" center color={C.onDark} style={{ marginTop: 6 }}>
          for every friend who books their first service — and they get ₹150 off too.
        </Text>
      </View>

      {/* Earnings so far */}
      <Row style={{ marginHorizontal: space.lg, marginTop: -16, marginBottom: 16, backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, paddingVertical: 14 }}>
        {[
          { v: '₹450', l: 'Earned so far' },
          { v: '3', l: 'Friends joined' },
          { v: '₹300', l: 'Pending' },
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
          <Text style={{ flex: 1, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, letterSpacing: 2, color: C.ink }}>{CODE}</Text>
          <Pressable onPress={systemShare} accessibilityLabel="Copy and share code"><Row style={{ gap: 6 }}><Icon name="copy" size={16} color={C.brandDark} /><Text variant="smallStrong" color={C.brandDark}>Copy</Text></Row></Pressable>
        </Row>
      </Card>

      {/* Share apps */}
      <View style={{ paddingHorizontal: space.lg, marginBottom: 8 }}>
        <Text variant="h3" style={{ marginBottom: 14 }}>Share via</Text>
        <Row style={{ justifyContent: 'space-between' }}>
          <AppBtn label="WhatsApp" onPress={() => shareVia(`whatsapp://send?text=${encodeURIComponent(MESSAGE)}`)}><WhatsApp /></AppBtn>
          <AppBtn label="SMS" onPress={() => shareVia(`sms:?body=${encodeURIComponent(MESSAGE)}`)}><Sms /></AppBtn>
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
            Rewards are credited after your friend's first booking is completed. Both rewards can be used on any service or withdrawn from your wallet.
          </Text>
        </View>
      </Card>
    </Screen>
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
