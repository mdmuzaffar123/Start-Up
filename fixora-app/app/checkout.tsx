import React, { useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button, Badge } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { DatePicker, TimePicker } from '@/components/SlotPicker';
import { useCart, computeBill, linePrice } from '@/store/cart';
import { ServicePhoto } from '@/components/Service';
import { useCatalog } from '@/store/catalog';
import { useBooking } from '@/store/booking';
import { isLoggedIn, useAuth } from '@/store/auth';
import { addressText, useDefaultAddress } from '@/store/addresses';
import { useProfile } from '@/store/profile';
import { useAccount, useAccountRefresh, useIsPlus } from '@/store/account';
import { pay as payFor } from '@/store/payment';
import { notify } from '@/lib/dialog';
import { ApiError } from '@/lib/client';
import type { PaymentMethod } from '@/lib/bookings';
import { firstOpenSlot, formatSlot, isOpen } from '@/lib/slots';
import { inr } from '@/lib/money';

type Step = 'cart' | 'slot' | 'pay';

export default function Checkout() {
  const [step, setStep] = useState<Step>('cart');
  const serviceById = useCatalog((s) => s.serviceById);
  const { lines, coupon, setQty, applyCoupon } = useCart();
  useAccountRefresh();
  const account = useAccount((s) => s.account);
  const isPlus = useIsPlus();
  const bill = computeBill(lines, coupon, isPlus);
  const [slot, setSlot] = useState(firstOpenSlot);
  const { name, phone } = useProfile();
  const address = useDefaultAddress();
  useAuth((s) => s.token); // re-render when the user logs in
  const loggedIn = isLoggedIn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pay, setPay] = useState<PaymentMethod>('later');

  const balance = account?.wallet ?? 0;
  const methods: { id: PaymentMethod; name: string; desc: string; offer?: string; icon: IconName; off?: boolean }[] = [
    { id: 'later', name: 'Pay after the service', desc: 'Inspect the work first, then pay', icon: 'shield' },
    {
      id: 'online', name: 'Pay online now', desc: account?.onlinePayments ? 'UPI, card or net banking' : 'Not available yet', icon: 'rupee',
      offer: account?.onlinePayments ? `${inr(account.onlineCashback)} cashback to your wallet after the visit` : undefined, off: !account?.onlinePayments,
    },
    { id: 'wallet', name: 'Fixora wallet', desc: `Balance ${inr(balance)}${balance < bill.total ? ' · not enough for this booking' : ''}`, icon: 'wallet', off: balance < bill.total },
  ];

  const stepLabel = step === 'cart' ? 'Your cart' : step === 'slot' ? 'Address & slot' : 'Payment';
  const stepNo = step === 'cart' ? 'Step 1 of 3' : step === 'slot' ? 'Step 2 of 3' : 'Step 3 of 3';

  const next = () => {
    if (step === 'cart') setStep('slot');
    else if (step === 'pay') placeBooking();
    else if (!loggedIn) router.push({ pathname: '/login', params: { next: 'checkout' } });
    else if (!phone) router.push({ pathname: '/login', params: { link: 'phone' } });
    else if (!address) router.push('/location');
    else if (!name) router.push('/profile-edit');
    else setStep('pay');
  };

  // A retry of the same order reuses its reference, so the server can't book it twice.
  const order = useRef({ key: '', ref: '' });
  const placeBooking = async () => {
    if (!address) return;
    const details = {
      items: lines.map((l) => ({ serviceId: l.id, package: l.pkg, qty: l.qty })),
      ...slot,
      contactName: name,
      addressId: address.id,
      paymentMethod: pay,
      coupon,
      expectedTotal: bill.total,
    };
    const key = JSON.stringify(details);
    if (order.current.key !== key) {
      order.current = { key, ref: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}` };
    }
    setBusy(true);
    setError(null);
    try {
      const booking = await useBooking.getState().place({ ...details, clientRef: order.current.ref });
      if (pay === 'online') {
        // The booking stands either way; it can also be paid from the tracking screen.
        await payFor({ purpose: 'booking', bookingCode: booking.code, method: 'online' }).catch((e) =>
          notify('Booked, but not paid yet', `${e.message} You can pay from the tracking screen.`)
        );
      }
      if (!isLoggedIn()) return; // the login ran out meanwhile
      router.replace({ pathname: '/confirmed', params: { code: booking.code } });
      useCart.getState().clear();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
      // The price moved: load the new prices so the cart shows the right total.
      if (e instanceof ApiError && e.status === 409) useCatalog.getState().hydrate();
    }
  };
  const back = () => {
    setError(null);
    if (step === 'cart') router.back();
    else if (step === 'slot') setStep('cart');
    else setStep('slot');
  };

  const cta =
    step === 'cart' ? 'Select slot' : step === 'slot' ? (!loggedIn ? 'Log in to book' : !phone ? 'Add your number' : !address ? 'Add your address' : !name ? 'Add your name' : 'Continue') : busy ? 'Booking…' : pay === 'later' ? 'Confirm booking' : `Book and pay ${inr(bill.total)}`;

  const blocked =
    busy ||
    lines.length === 0 ||
    (step === 'slot' && !isOpen(slot)) ||
    (step === 'pay' && !!methods.find((m) => m.id === pay)?.off);

  return (
    <Screen
      edges={['top']}
      header={<Header title={stepLabel} step={stepNo} onBack={back} />}
      footer={
        <Row style={{ gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="price">{inr(bill.total)}</Text>
            <Text variant="caption" color={C.muted}>
              {step === 'cart'
                ? `${bill.count} service${bill.count === 1 ? '' : 's'}`
                : step === 'slot'
                ? isOpen(slot)
                  ? formatSlot(slot)
                  : 'Pick a time'
                : pay === 'later'
                ? 'Due after job is complete'
                : pay === 'wallet'
                ? 'From your wallet'
                : 'Paid now'}
            </Text>
          </View>
          <Button title={cta} disabled={blocked} onPress={next} />
        </Row>
      }
    >
      {!!error && (
        <View accessibilityRole="alert" style={{ margin: space.lg, backgroundColor: C.dangerSoft, borderWidth: 1, borderColor: C.dangerEdge, borderRadius: radius.card, padding: 13 }}>
          <Text variant="small" color={C.danger}>{error}</Text>
        </View>
      )}

      {step === 'cart' && lines.length === 0 && (
        <View style={{ alignItems: 'center', paddingVertical: 64, paddingHorizontal: 24 }}>
          <Icon name="calendar" size={56} color={C.hint} strokeWidth={1.5} />
          <Text variant="h3" style={{ marginTop: 14 }}>Your cart is empty</Text>
          <Text variant="small" center color={C.muted} style={{ marginTop: 6, marginBottom: 16 }}>Add a service to book a visit.</Text>
          <Button title="Browse services" onPress={() => router.replace('/(tabs)')} />
        </View>
      )}

      {step === 'cart' && lines.length > 0 && (
        <>
          <Card raised style={{ margin: space.lg, marginBottom: 12 }}>
            {lines.map((l) => {
              const s = serviceById(l.id);
              if (!s) return null;
              return (
                <Row key={`${l.id}/${l.pkg}`} style={{ alignItems: 'flex-start', gap: 12, paddingBottom: 14, marginBottom: 14, borderBottomWidth: 1, borderColor: C.hairline }}>
                  <ServicePhoto service={s} style={{ width: 56, height: 56, borderRadius: radius.md }} />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{s.name}</Text>
                    <Text variant="caption" color={C.muted} style={{ marginTop: 3 }}>{l.pkg ?? s.meta}</Text>
                    <Text variant="price" style={{ fontSize: 14.5, marginTop: 7 }}>{inr(linePrice(l) * l.qty)}</Text>
                  </View>
                  <Row style={{ borderWidth: 1.5, borderColor: C.brandEdge, borderRadius: 9 }}>
                    <Pressable accessibilityLabel="Reduce quantity" onPress={() => setQty(l, l.qty - 1)} style={stepBtn}><Icon name="minus" size={16} color={C.brand} /></Pressable>
                    <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 13.5, color: C.brand, minWidth: 16, textAlign: 'center' }}>{l.qty}</Text>
                    <Pressable accessibilityLabel="Increase quantity" onPress={() => setQty(l, l.qty + 1)} style={stepBtn}><Icon name="plus" size={16} color={C.brand} /></Pressable>
                  </Row>
                </Row>
              );
            })}
            <Pressable onPress={() => router.push('/services')}>
              <Row style={{ gap: 7 }}><Icon name="plus" size={15} color={C.brand} /><Text variant="smallStrong" color={C.brandDark}>Add another service</Text></Row>
            </Pressable>
          </Card>

          <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
            <Text variant="h3" style={{ marginBottom: 12 }}>Offers</Text>
            <Pressable onPress={() => applyCoupon(coupon ? null : 'FIXORA20')} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: coupon ? C.success : '#E0C9B2', backgroundColor: coupon ? '#F2FAF4' : '#FDF7F1', borderRadius: radius.card, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <Icon name="gift" size={19} color={C.accentInk} />
              <View style={{ flex: 1 }}>
                <Text variant="smallStrong">{coupon ? 'FIXORA20 applied' : 'Apply a coupon'}</Text>
                <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{coupon ? `You saved ${inr(bill.couponDiscount)}` : 'FIXORA20: 20% off your first booking'}</Text>
              </View>
              <Text variant="smallStrong" color={C.accentInk}>{coupon ? 'Remove' : 'Apply'}</Text>
            </Pressable>
          </Card>

          <BillCard bill={bill} coupon={coupon} isPlus={isPlus} />
        </>
      )}

      {step === 'slot' && (
        <>
          <Section title="Service address">
            <Row style={{ gap: 12, alignItems: 'flex-start', borderWidth: 1, borderColor: C.line, borderRadius: radius.card, padding: 14 }}>
              <Icon name="home" size={19} color={C.brand} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{address ? `${address.label}${name ? ` · ${name}` : ''}` : 'No address yet'}</Text>
                <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{address ? `${[addressText(address), phone].filter(Boolean).join(' · ')}` : 'Tell us where to send the professional.'}</Text>
              </View>
              <Pressable onPress={() => router.push('/location')}><Text variant="smallStrong" color={C.brandDark}>{address ? 'Change' : 'Add'}</Text></Pressable>
            </Row>
          </Section>

          <Section title="Pick a date">
            <DatePicker slot={slot} onChange={setSlot} />
          </Section>

          <Section title="Pick a start time">
            <TimePicker slot={slot} onChange={setSlot} />
          </Section>
        </>
      )}

      {step === 'pay' && (
        <>
          <View style={{ backgroundColor: C.brandDark, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1 }}>
              <Text variant="small" color={C.brandMint}>{bill.count} service{bill.count === 1 ? '' : 's'} · {formatSlot(slot)}</Text>
              <Text variant="priceLg" color={C.surface} style={{ fontSize: 24, marginTop: 3 }}>{inr(bill.total)}</Text>
            </View>
          </View>

          <Section title="How would you like to pay?">
            {methods.map((m) => {
              const on = pay === m.id;
              return (
                  <Pressable key={m.id} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: m.off }} disabled={m.off} onPress={() => setPay(m.id)} style={{ borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: on ? C.brandTint : C.surface, borderRadius: radius.card, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10, opacity: m.off ? 0.55 : 1 }}>
                    <View style={{ width: 19, height: 19, borderRadius: radius.pill, borderWidth: 2, borderColor: on ? C.brand : '#C3CAC3', backgroundColor: on ? C.brand : C.surface }} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong">{m.name}</Text>
                      <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{m.desc}</Text>
                      {!!m.offer && (
                        <Row style={{ gap: 5, marginTop: 6 }}>
                          <Icon name="gift" size={13} color={C.success} />
                          <Text variant="caption" color={C.success} style={{ fontFamily: 'Inter_600SemiBold' }}>{m.offer}</Text>
                        </Row>
                      )}
                    </View>
                    {m.id === 'later' && <Badge label="Safest" bg={C.successSoft} fg={C.success} />}
                    <Icon name={m.icon} size={20} color={on ? C.brand : C.muted} />
                  </Pressable>

              );
            })}

            <Row style={{ gap: 11, alignItems: 'flex-start', marginTop: 4 }}>
              <Icon name="shield" size={18} color={C.brand} />
              <Text variant="small" color={C.muted} style={{ flex: 1 }}>{account?.testPayments ? 'Online payment is in test mode: no real money is taken.' : 'Online payments go through Razorpay’s secure page, here in the app. Fixora never sees your card number or UPI PIN.'}</Text>
            </Row>
          </Section>
        </>
      )}
    </Screen>
  );
}

function BillCard({ bill, coupon, isPlus }: { bill: ReturnType<typeof computeBill>; coupon: string | null; isPlus: boolean }) {
  return (
    <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
      <Text variant="h3" style={{ marginBottom: 12 }}>Bill details</Text>
      <BillRow k="Item total" v={inr(bill.itemTotal)} />
      <BillRow k={isPlus ? 'Visit fee (Plus — waived)' : 'Visit & convenience fee'} v={isPlus ? '₹0' : inr(bill.visitFee)} />
      {!!coupon && <BillRow k="Coupon FIXORA20" v={`− ${inr(bill.couponDiscount)}`} color={C.success} />}
      {isPlus && <BillRow k="Fixora Plus 10% off" v={`− ${inr(bill.plusDiscount)}`} color={C.success} />}
      <BillRow k="Taxes (GST 18%)" v={inr(bill.tax)} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.border, borderStyle: 'dashed', paddingTop: 12, marginTop: 10 }}>
        <Text variant="bodyStrong">To pay</Text>
        <Text variant="price">{inr(bill.total)}</Text>
      </Row>
      <View style={{ marginTop: 14, backgroundColor: C.brandSoft, borderRadius: radius.md, padding: 11 }}>
        <Text variant="small" color={C.brandDark}>Pay now or after the job is done. Price is final — no charge for materials listed as included.</Text>
      </View>
    </Card>
  );
}

function BillRow({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
      <Text variant="small" color={color ?? C.ink2}>{k}</Text>
      <Text variant="small" color={color ?? C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{v}</Text>
    </Row>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: C.surface, padding: space.screen, borderBottomWidth: 8, borderColor: C.ground }}>
      <Text variant="h3" style={{ marginBottom: 12 }}>{title}</Text>
      {children}
    </View>
  );
}

const stepBtn = { width: 30, height: 34, alignItems: 'center' as const, justifyContent: 'center' as const };
