import React, { useState } from 'react';
import { View, Pressable, TextInput, ActivityIndicator, Alert } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { downloadInvoice } from '@/lib/invoice';
import { bookingTitle, groupBookings, paymentLine, useBooking } from '@/store/booking';
import type { Booking } from '@/lib/bookings';
import { formatMoment } from '@/lib/slots';
import { inr } from '@/lib/money';
import { notify } from '@/lib/dialog';
import { useAccount } from '@/store/account';
import { useCatalog } from '@/store/catalog';
import { pay } from '@/store/payment';

const WORDS = ['', 'Poor', 'Below par', 'Okay', 'Good', 'Excellent'];
const TAGS = ['On time', 'Thorough', 'Polite', 'Clean worker', 'Explained the work', 'Carried own tools'];
const TIPS = [0, 30, 50, 100];

function invoiceFor(b: Booking) {
  const { rules } = useCatalog.getState();
  return {
    bookingId: b.code,
    date: formatMoment(b.history.completed!),
    customerName: b.contactName,
    address: b.address,
    lines: b.items.map((i) => ({ name: i.package ? `${i.name} (${i.package})` : i.name, qty: i.qty, amount: i.price * i.qty })),
    itemTotal: b.itemTotal,
    visitFee: b.visitFee,
    discount: b.discount + b.methodDiscount,
    tax: b.tax,
    gstPercent: b.gstPercent,
    company: { name: rules.companyName, address: rules.companyAddress, gstin: rules.companyGstin },
    total: b.total,
    paymentMode: paymentLine(b),
  };
}

export default function Rate() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const completed = groupBookings(useBooking((s) => s.bookings) ?? []).completed;
  const booking = code ? completed.find((b) => b.code === code) : completed.find((b) => !b.rating) ?? completed[0];
  if (!booking) return <Redirect href="/(tabs)/bookings" />;
  return <RateBooking booking={booking} />;
}

function RateBooking({ booking }: { booking: Booking }) {
  const pro = booking.proName?.split(' ')[0] ?? 'your professional';
  const [rating, setRating] = useState(booking.rating ?? 0);
  const [review, setReview] = useState('');
  const [saving, setSaving] = useState(false);
  const [tags, setTags] = useState<number[]>([]);
  const [tip, setTip] = useState(0);
  const account = useAccount((s) => s.account);
  // Tips come from the wallet if it has enough, otherwise from an online payment.
  const tipFrom = (account?.wallet ?? 0) >= tip ? 'wallet' : 'online';
  const canTip = !booking.tip && !!booking.proName && (!!account?.onlinePayments || (account?.wallet ?? 0) >= TIPS[1]);
  const [busy, setBusy] = useState(false);

  const toggleTag = (i: number) => setTags((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]));

  const getInvoice = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await downloadInvoice(invoiceFor(booking));
    } catch (e) {
      Alert.alert(
        "Couldn't create the invoice",
        (e instanceof Error ? e.message : 'Something went wrong') +
          '\n\nPlease try again, or reach us from Help & support.'
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setSaving(true);
    try {
      // Already rated if they came back from an unfinished tip payment.
      if (!booking.rating) await useBooking.getState().rate(booking.code, { rating, tags: tags.map((i) => TAGS[i]), review: review.trim() });
    } catch (e) {
      notify("Couldn't save your rating", (e as Error).message);
      setSaving(false);
      return;
    }
    if (!tip) {
      router.replace('/(tabs)');
      return;
    }
    try {
      if (await pay({ purpose: 'tip', bookingCode: booking.code, amount: tip, method: tipFrom })) {
        router.replace('/(tabs)');
        return;
      }
    } catch (e) {
      notify("Your rating is saved, but the tip didn't go through", (e as Error).message);
    }
    setSaving(false);
  };

  return (
    <Screen
      edges={['top']}
      header={<Header title="Rate this visit" />}
      footer={
        <Row style={{ gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="small" color={C.muted}>{rating === 0 ? 'Tap a star to rate' : tip === 0 ? 'No tip added' : `Tip ${inr(tip)} · ${tipFrom === 'wallet' ? 'from your wallet' : 'paid online'}`}</Text>
          </View>
          <Button title={saving ? 'Saving…' : 'Submit'} disabled={saving || rating === 0} onPress={submit} />
        </Row>
      }
    >
      <View style={{ marginHorizontal: space.lg, marginTop: 14, marginBottom: 12, backgroundColor: C.successSoft, borderRadius: radius.card, padding: 15, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ width: 38, height: 38, borderRadius: radius.pill, backgroundColor: C.success, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={19} color={C.surface} strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" color={C.successInk}>{inr(booking.total)} · {paymentLine(booking)}{booking.tip ? ` · tip ${inr(booking.tip)}` : ''}</Text>
          <Text variant="caption" color="#2F6B45" style={{ marginTop: 2 }}>{booking.code} · {formatMoment(booking.history.completed!)}</Text>
        </View>
      </View>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12, alignItems: 'center' }}>
        <Avatar initials={(booking.proName ?? '?')[0]} size={56} bg={C.brandSoft} fg={C.brandDark} />
        <Text variant="h3" style={{ marginTop: 12, marginBottom: 4 }}>How was {pro}?</Text>
        <Text variant="small" color={C.muted} style={{ marginBottom: 10 }}>{bookingTitle(booking)}</Text>
        <Row style={{ gap: 2 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} accessibilityLabel={`Rate ${n} of 5`} onPress={() => setRating(n)} hitSlop={4} style={{ padding: 4 }}>
              <Icon name="star" size={34} color={n <= rating ? C.warn : '#D7DBD5'} filled={n <= rating} />
            </Pressable>
          ))}
        </Row>
        <Text variant="smallStrong" color={C.brandDark} style={{ marginTop: 10 }}>{WORDS[rating]}</Text>
        <View style={{ marginTop: 12, backgroundColor: C.brandTint, borderRadius: radius.md, padding: 11, flexDirection: 'row', gap: 9, alignItems: 'center' }}>
          <Icon name="sparkle" size={16} color={C.brand} />
          <Text variant="caption" color={C.brandDark} style={{ flex: 1 }}>
            Your rating counts towards {pro}'s average score.
          </Text>
        </View>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 13 }}>What went well?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TAGS.map((t, i) => {
            const on = tags.includes(i);
            return (
              <Pressable key={t} onPress={() => toggleTag(i)} style={{ borderWidth: 1.5, borderColor: on ? C.brand : C.borderStrong, backgroundColor: on ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 8 }}>
                <Text variant="small" color={on ? C.brandDark : C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{t}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          value={review}
          onChangeText={setReview}
          maxLength={1000}
          placeholder="Tell other neighbours what to expect (optional)"
          placeholderTextColor={C.faint}
          multiline
          style={{ marginTop: 14, borderWidth: 1.5, borderColor: C.border, borderRadius: radius.card, padding: 12, fontFamily: 'Inter_400Regular', fontSize: 13.5, color: C.ink, minHeight: 72, textAlignVertical: 'top' }}
        />
      </Card>

      {canTip && <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 4 }}>Add a tip</Text>
        <Text variant="small" color={C.muted} style={{ marginBottom: 13 }}>100% of the tip goes to {pro}.</Text>
        <Row style={{ gap: 8 }}>
          {TIPS.map((t) => (
            <Pressable key={t} accessibilityRole="button" onPress={() => setTip(t)} style={{ flex: 1, borderWidth: 1.5, borderColor: tip === t ? C.brand : C.borderStrong, backgroundColor: tip === t ? C.brand : C.surface, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center' }}>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: tip === t ? C.surface : C.ink2 }}>{t ? inr(t) : 'No tip'}</Text>
            </Pressable>
          ))}
        </Row>
      </Card>}

      <Card raised style={{ marginHorizontal: space.lg }}>
        <Row style={{ gap: 12, alignItems: 'center', marginBottom: 13 }}>
          <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="download" size={20} color={C.brandDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Download your invoice</Text>
            <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>A PDF to keep for your records.</Text>
          </View>
        </Row>
        <Button
          title={busy ? 'Preparing…' : 'Download invoice (PDF)'}
          kind="secondary"
          full
          disabled={busy}
          left={busy ? <ActivityIndicator size="small" color={C.brand} /> : <Icon name="download" size={17} color={C.ink} />}
          onPress={getInvoice}
        />
      </Card>
    </Screen>
  );
}
