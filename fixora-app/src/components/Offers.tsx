import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Card, Row, Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { couponOff, useCart, type Coupon } from '@/store/cart';
import { checkCoupon, couponNeeds, useCoupons } from '@/store/coupons';
import { inr } from '@/lib/money';

const FIRST = 3; // shown before "See all"

/** The cart's offers: what you can use, what it saves, and a box for a code. */
export function Offers({ saved }: { saved: number }) {
  const { lines, coupon, applyCoupon } = useCart();
  const list = useCoupons((s) => s.list) ?? [];
  const [all, setAll] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const best = [...list].sort((a, b) => couponOff(b, lines) - couponOff(a, lines));
  const apply = (c: Coupon | null) => {
    setProblem('');
    setCode('');
    applyCoupon(c);
  };
  const applyTyped = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    setProblem('');
    try {
      const c = await checkCoupon(code);
      const needs = couponNeeds(c, useCart.getState().lines);
      if (needs) setProblem(`${c.code}: ${needs}`);
      else apply(c);
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
      <Text variant="h3" style={{ marginBottom: 12 }}>Offers</Text>
      {coupon ? (
        <Offer on title={`${coupon.code} applied`} note={saved ? `You save ${inr(saved)}` : couponNeeds(coupon, lines) ?? ''} action="Remove" onPress={() => apply(null)} />
      ) : (
        <>
          {best.slice(0, all ? undefined : FIRST).map((c) => {
            const needs = couponNeeds(c, lines);
            return <Offer key={c.code} title={c.title} note={needs ?? [c.code, c.detail].filter(Boolean).join(' · ')} action={needs ? undefined : `Save ${inr(couponOff(c, lines))}`} onPress={() => apply(c)} />;
          })}
          {best.length > FIRST && !all && (
            <Pressable accessibilityRole="button" onPress={() => setAll(true)} style={{ paddingVertical: 8 }}>
              <Text variant="smallStrong" color={C.brandDark}>See all {best.length} offers</Text>
            </Pressable>
          )}
          <Row style={{ borderWidth: 1.5, borderColor: problem ? C.danger : C.border, borderRadius: radius.card, paddingLeft: 13, paddingRight: 4, minHeight: 48, marginTop: best.length ? 4 : 0 }}>
            <TextInput
              accessibilityLabel="Coupon code"
              value={code}
              onChangeText={(t) => { setCode(t.toUpperCase()); setProblem(''); }}
              onSubmitEditing={applyTyped}
              placeholder="Have a code?"
              placeholderTextColor={C.faint}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              style={{ flex: 1, minWidth: 0, fontFamily: font.medium, fontSize: 15, color: C.ink, paddingVertical: 10 }}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Apply code" disabled={!code.trim() || busy} onPress={applyTyped} style={{ padding: 12, opacity: code.trim() && !busy ? 1 : 0.45 }}>
              <Text variant="smallStrong" color={C.accentInk}>Apply</Text>
            </Pressable>
          </Row>
          {!!problem && <Text variant="small" color={C.danger} style={{ marginTop: 8 }}>{problem}</Text>}
        </>
      )}
    </Card>
  );
}

/** Without an `action` it can't be used yet, and says why. */
function Offer({ title, note, action, on, onPress }: { title: string; note: string; action?: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!action}
      onPress={onPress}
      style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: on ? C.success : action ? '#E0C9B2' : C.border, backgroundColor: on ? '#F2FAF4' : action ? '#FDF7F1' : C.surface, borderRadius: radius.card, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: on ? 0 : 8 }}
    >
      <Icon name={on ? 'check' : 'gift'} size={19} color={on ? C.success : action ? C.accentInk : C.hint} />
      <View style={{ flex: 1 }}>
        <Text variant="smallStrong" color={action ? C.ink : C.muted}>{title}</Text>
        {!!note && <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{note}</Text>}
      </View>
      {!!action && <Text variant="smallStrong" color={C.accentInk}>{action}</Text>}
    </Pressable>
  );
}
