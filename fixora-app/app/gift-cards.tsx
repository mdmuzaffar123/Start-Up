import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button, Badge } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { LoginFirst } from '@/components/Menu';
import { asUser, isLoggedIn } from '@/store/auth';
import { useAccount, useAccountRefresh } from '@/store/account';
import { pay, type GiftDesign } from '@/store/payment';
import { request } from '@/lib/client';
import { notify } from '@/lib/dialog';
import { inr } from '@/lib/money';

type GiftCard = { code: string; amount: number; design: GiftDesign; message: string; status: 'ready' | 'redeemed'; createdAt: string };

const DESIGNS: Record<GiftDesign, { name: string; title: string; bg: string; shape: string }> = {
  classic: { name: 'Classic', title: 'A gift for your home', bg: C.brandDark, shape: C.brand },
  birthday: { name: 'Birthday', title: 'Happy birthday!', bg: '#8B3F5A', shape: '#A95774' },
  festival: { name: 'Festival', title: 'Happy festivities!', bg: '#B7591F', shape: '#CF7237' },
  thanks: { name: 'Thank you', title: 'Thank you!', bg: '#3C4A8B', shape: '#5666AE' },
};
const AMOUNTS = [500, 1000, 2000];
const MIN = 100;
const MAX = 5000;
const STEPS = ['Pick a card, an amount and a few kind words', 'Pay, and send the code to anyone you like', 'They add it to their Fixora wallet and book'];

/** ABCD-EFGH-JKLM */
const spaced = (code: string) => code.replace(/(.{4})(?=.)/g, '$1-');

export default function GiftCards() {
  useAccountRefresh();
  const { width } = useWindowDimensions();
  const account = useAccount((s) => s.account);
  const [cards, setCards] = useState<GiftCard[]>([]);
  const [design, setDesign] = useState<GiftDesign>('classic');
  const [amount, setAmount] = useState(1000);
  const [other, setOther] = useState<string | null>(null); // typed amount
  const [message, setMessage] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    // Older cards aren't worth an error message; the page works without them.
    if (isLoggedIn()) asUser((t) => request<GiftCard[]>(t, 'GET', '/gift-cards')).then(setCards, () => {});
  }, []);
  useFocusEffect(load);

  if (!isLoggedIn()) return <Screen header={<Header title="Gift cards" />}><LoginFirst why="Log in to buy or use a gift card." /></Screen>;

  const value = other === null ? amount : parseInt(other || '0', 10);
  const valid = value >= MIN && value <= MAX;

  const buy = async () => {
    setBusy(true);
    try {
      if (await pay({ purpose: 'gift', amount: value, design, message: message.trim(), method: 'online' })) {
        setMessage('');
        load();
      }
    } catch (e) {
      notify("Couldn't buy the gift card", (e as Error).message);
    }
    setBusy(false);
  };

  const redeem = async () => {
    setBusy(true);
    try {
      const got = await asUser((t) => request<{ amount: number }>(t, 'POST', '/gift-cards/redeem', { code }));
      setCode('');
      useAccount.getState().refresh();
      notify('Gift card added', `${inr(got.amount)} is in your Fixora wallet.`);
    } catch (e) {
      notify("Couldn't use this code", (e as Error).message);
    }
    setBusy(false);
  };

  const send = (c: GiftCard) =>
    Share.share({ message: `${c.message ? `${c.message}\n\n` : ''}Here's a Fixora gift card worth ${inr(c.amount)}. In the Fixora app, open Account → Gift cards and enter this code: ${spaced(c.code)}` }).catch(() => {});

  return (
    <Screen
      header={<Header title="Gift cards" />}
      footer={account?.giftCards ? <Button title={valid ? `Pay ${inr(value)}` : `Choose ${inr(MIN)} to ${inr(MAX)}`} full disabled={busy || !valid} onPress={buy} /> : undefined}
      contentStyle={{ paddingTop: space.lg, gap: 14 }}
    >
      {account?.giftCards ? (
        <>
          <Preview design={design} amount={valid ? value : null} message={message} width={width - space.lg * 2} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: 10 }}>
            {(Object.keys(DESIGNS) as GiftDesign[]).map((d) => (
              <Pressable key={d} accessibilityRole="radio" accessibilityLabel={DESIGNS[d].name} accessibilityState={{ checked: d === design }} onPress={() => setDesign(d)} style={{ alignItems: 'center', gap: 6 }}>
                <View style={{ padding: 3, borderRadius: radius.md + 3, borderWidth: 2, borderColor: d === design ? C.brand : 'transparent' }}>
                  <View style={{ width: 74, height: 46, borderRadius: radius.md, backgroundColor: DESIGNS[d].bg, alignItems: 'center', justifyContent: 'center' }}><Icon name="gift" size={20} color={C.surface} /></View>
                </View>
                <Text variant="caption" color={d === design ? C.brandDark : C.muted}>{DESIGNS[d].name}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <Card raised style={{ marginHorizontal: space.lg }}>
            <Text variant="h3" style={{ marginBottom: 12 }}>Amount</Text>
            <Row style={{ gap: 8 }}>
              {AMOUNTS.map((a) => <Choice key={a} label={inr(a)} note={a === 1000 ? 'Popular' : undefined} on={other === null && amount === a} onPress={() => { setOther(null); setAmount(a); }} />)}
              <Choice label="Other" on={other !== null} onPress={() => setOther((o) => o ?? '')} />
            </Row>
            {other !== null && (
              <TextInput accessibilityLabel="Gift amount" autoFocus value={other} onChangeText={(t) => setOther(t.replace(/\D/g, '').slice(0, 4))} placeholder={`${inr(MIN)} to ${inr(MAX)}`} placeholderTextColor={C.faint} keyboardType="number-pad" style={[box, { marginTop: 12, fontFamily: font.display, fontSize: 18 }]} />
            )}
            <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }}>
              <Text variant="h3">Your message</Text>
              <Text variant="caption" color={C.muted}>{message.length}/120</Text>
            </Row>
            <TextInput accessibilityLabel="Your message" value={message} onChangeText={setMessage} maxLength={120} multiline placeholder="Write something kind (optional)" placeholderTextColor={C.faint} style={[box, { minHeight: 76, textAlignVertical: 'top' }]} />
            {account.testPayments && <Text variant="caption" color={C.muted} style={{ marginTop: 12 }}>Test mode: no real money is used.</Text>}
          </Card>
        </>
      ) : (
        <Card raised style={{ marginHorizontal: space.lg }}>
          <Text variant="h3">Sending gift cards is coming soon</Text>
          <Text variant="small" color={C.muted} style={{ marginTop: 5 }}>If someone gave you a code, you can add it below.</Text>
        </Card>
      )}

      <Card raised style={{ marginHorizontal: space.lg }}>
        <Text variant="h3">Have a gift card?</Text>
        <Row style={{ gap: 10, marginTop: 12 }}>
          <TextInput accessibilityLabel="Gift card code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={16} placeholder="ABCD-EFGH-JKLM" placeholderTextColor={C.faint} style={[box, { flex: 1, minWidth: 0 }]} />
          <Button title="Redeem" kind="dark" disabled={busy || code.replace(/[^a-z0-9]/gi, '').length < 12} style={{ minHeight: 48, borderRadius: radius.md, paddingHorizontal: 18 }} onPress={redeem} />
        </Row>
      </Card>

      {cards.length > 0 && (
        <Card raised style={{ marginHorizontal: space.lg }}>
          <Text variant="h3" style={{ marginBottom: 6 }}>Cards you bought</Text>
          {cards.map((c, i) => (
            <Row key={c.code} style={{ gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: C.hairline }}>
              <View style={{ width: 46, height: 32, borderRadius: radius.sm, backgroundColor: DESIGNS[c.design].bg, alignItems: 'center', justifyContent: 'center' }}><Icon name="gift" size={15} color={C.surface} /></View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{inr(c.amount)}</Text>
                <Text selectable variant="caption" color={C.muted}>{spaced(c.code)}</Text>
              </View>
              {c.status === 'ready'
                ? <Button title="Send" kind="secondary" style={{ minHeight: 38, paddingHorizontal: 18 }} onPress={() => send(c)} />
                : <Badge label="Used" bg={C.sunken} fg={C.muted} />}
            </Row>
          ))}
        </Card>
      )}

      <Card raised style={{ marginHorizontal: space.lg }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>How it works</Text>
        {STEPS.map((s, i) => (
          <Row key={s} style={{ gap: 12, marginBottom: 12 }}>
            <View style={{ width: 26, height: 26, borderRadius: radius.pill, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Text variant="smallStrong" color={C.brandDark}>{i + 1}</Text></View>
            <Text variant="body" color={C.ink2} style={{ flex: 1 }}>{s}</Text>
          </Row>
        ))}
        <Text variant="caption" color={C.muted}>Anyone with the code can use it once. It can be spent on Fixora but not turned into cash.</Text>
      </Card>
    </Screen>
  );
}

function Preview({ design, amount, message, width }: { design: GiftDesign; amount: number | null; message: string; width: number }) {
  const d = DESIGNS[design];
  return (
    <View style={{ marginHorizontal: space.lg, height: width * 0.56, borderRadius: radius.sheet, backgroundColor: d.bg, overflow: 'hidden', padding: 20, justifyContent: 'space-between' }}>
      <View style={{ position: 'absolute', right: 0, top: 0 }}>
        <Svg width={width * 0.6} height={width * 0.56} viewBox="0 0 200 187" fill="none">
          <Circle cx={160} cy={40} r={78} fill={d.shape} />
          <Circle cx={196} cy={160} r={46} fill={d.shape} />
          <Path d="M118 62h70v52h-70zM110 46h86v18h-86zM153 46v68M153 46c-10-22-32-18-26-6 4 7 16 6 26 6Zm0 0c10-22 32-18 26-6-4 7-16 6-26 6Z" stroke={C.surface} strokeWidth={3.5} strokeLinejoin="round" />
        </Svg>
      </View>
      <View style={{ width: '58%' }}>
        <Text variant="smallStrong" color={C.surface}>Fixora</Text>
        <Text color={C.surface} style={{ fontFamily: font.display, fontSize: 21, lineHeight: 26, marginTop: 6 }}>{d.title}</Text>
      </View>
      <View>
        {!!message && <Text variant="small" color={C.surface} numberOfLines={2} style={{ marginBottom: 6 }}>“{message}”</Text>}
        <Text color={C.surface} style={{ fontFamily: font.display, fontSize: 30, lineHeight: 35 }}>{amount ? inr(amount) : '₹ –'}</Text>
      </View>
    </View>
  );
}

function Choice({ label, note, on, onPress }: { label: string; note?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={{ flex: 1, height: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: on ? C.brandTint : C.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="smallStrong" color={on ? C.brandDark : C.ink}>{label}</Text>
      {!!note && <Text style={{ fontFamily: font.semibold, fontSize: 10, color: C.accentInk }}>{note}</Text>}
    </Pressable>
  );
}

const box = { borderWidth: 1.5, borderColor: C.border, borderRadius: radius.md, minHeight: 48, paddingHorizontal: 13, paddingVertical: 10, fontFamily: font.medium, fontSize: 15, color: C.ink };
