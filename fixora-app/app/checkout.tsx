import React, { useRef, useState } from 'react';
import { View, Pressable, TextInput } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button, Badge } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { DatePicker, TimePicker } from '@/components/SlotPicker';
import { useCart, computeBill, linePrice } from '@/store/cart';
import { useCatalog } from '@/store/catalog';
import { useBooking } from '@/store/booking';
import { isLoggedIn, useAuth } from '@/store/auth';
import { addressText, useDefaultAddress } from '@/store/addresses';
import { useProfile } from '@/store/profile';
import { ApiError } from '@/lib/client';
import type { PaymentMethod } from '@/lib/bookings';
import { firstOpenSlot, formatSlot, isOpen } from '@/lib/slots';
import { inr } from '@/lib/money';

type Step = 'cart' | 'slot' | 'pay';

// Payment methods and their admin-set offers (shown against the method they apply to).
const methods: { id: PaymentMethod; name: string; desc: string; offer?: string; icon: any }[] = [
  { id: 'later', name: 'Pay after the service', desc: 'Inspect the work first, then pay', icon: 'shield' },
  { id: 'upi', name: 'UPI', desc: 'GPay, PhonePe, Paytm, BHIM', offer: '₹25 cashback to wallet', icon: 'rupee' },
  { id: 'card', name: 'Credit / Debit card', desc: 'Visa, Mastercard, RuPay', offer: '10% off up to ₹150 · HDFC cards', icon: 'card' },
  { id: 'wallet', name: 'Fixora wallet', desc: 'Balance ₹420 · rest on UPI', icon: 'wallet' },
];

const upiApps = ['GPay', 'PhonePe', 'Paytm', 'BHIM'];

export default function Checkout() {
  const [step, setStep] = useState<Step>('cart');
  const serviceById = useCatalog((s) => s.serviceById);
  const { lines, coupon, isPlus, setQty, applyCoupon } = useCart();
  const bill = computeBill(lines, coupon, isPlus);
  const [slot, setSlot] = useState(firstOpenSlot);
  const { name, phone } = useProfile();
  const address = useDefaultAddress();
  useAuth((s) => s.token); // re-render when the user logs in
  const loggedIn = isLoggedIn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pay, setPay] = useState<PaymentMethod>('later');
  const [upiId, setUpiId] = useState('');
  const [card, setCard] = useState({ num: '', exp: '', cvv: '', name: '' });

  const stepLabel = step === 'cart' ? 'Your cart' : step === 'slot' ? 'Address & slot' : 'Payment';
  const stepNo = step === 'cart' ? 'Step 1 of 3' : step === 'slot' ? 'Step 2 of 3' : 'Step 3 of 3';

  // Offers reduce what the user pays on prepaid methods.
  const methodDiscount = pay === 'upi' ? 25 : pay === 'card' ? Math.min(150, Math.round((bill.total * 10) / 100)) : 0;
  const payTotal = pay === 'later' ? bill.total : bill.total - methodDiscount;

  const payReady =
    pay === 'later' ||
    pay === 'wallet' ||
    (pay === 'upi' && /.+@.+/.test(upiId)) ||
    (pay === 'card' && card.num.replace(/\s/g, '').length >= 15 && card.exp.length === 5 && card.cvv.length >= 3);

  const next = () => {
    if (step === 'cart') setStep('slot');
    else if (step === 'pay') placeBooking();
    else if (!loggedIn) router.push({ pathname: '/login', params: { next: 'checkout' } });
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
      expectedTotal: payTotal,
    };
    const key = JSON.stringify(details);
    if (order.current.key !== key) {
      order.current = { key, ref: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}` };
    }
    setBusy(true);
    setError(null);
    try {
      const booking = await useBooking.getState().place({ ...details, clientRef: order.current.ref });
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
    step === 'cart' ? 'Select slot' : step === 'slot' ? (!loggedIn ? 'Log in to book' : !address ? 'Add your address' : !name ? 'Add your name' : 'Continue') : busy ? 'Booking…' : pay === 'later' ? 'Confirm booking' : `Pay ${inr(payTotal)}`;

  const blocked =
    busy ||
    lines.length === 0 ||
    (step === 'slot' && !isOpen(slot)) ||
    (step === 'pay' && !payReady);

  return (
    <Screen
      edges={['top']}
      header={<Header title={stepLabel} step={stepNo} onBack={back} />}
      footer={
        <Row style={{ gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="price">{step === 'pay' ? inr(payTotal) : inr(bill.total)}</Text>
            <Text variant="caption" color={C.muted}>
              {step === 'cart'
                ? `${bill.count} service${bill.count === 1 ? '' : 's'}`
                : step === 'slot'
                ? isOpen(slot)
                  ? formatSlot(slot)
                  : 'Pick a time'
                : pay === 'later'
                ? 'Due after job is complete'
                : methodDiscount > 0
                ? `${inr(methodDiscount)} offer applied`
                : 'Prepaid'}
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
                  <View style={{ width: 46, height: 46, borderRadius: radius.md, backgroundColor: C.tint[s.tint].bg, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={s.icon} size={22} color={C.tint[s.tint].fg} strokeWidth={1.5} />
                  </View>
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
            <Pressable onPress={() => router.push('/category/cleaning')}>
              <Row style={{ gap: 7 }}><Icon name="plus" size={15} color={C.brand} /><Text variant="smallStrong" color={C.brandDark}>Add another service</Text></Row>
            </Pressable>
          </Card>

          <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
            <Text variant="h3" style={{ marginBottom: 12 }}>Offers</Text>
            <Pressable onPress={() => applyCoupon(coupon ? null : 'FIXORA20')} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: coupon ? C.success : '#E0C9B2', backgroundColor: coupon ? '#F2FAF4' : '#FDF7F1', borderRadius: radius.card, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <Icon name="gift" size={19} color={C.accentInk} />
              <View style={{ flex: 1 }}>
                <Text variant="smallStrong">{coupon ? 'FIXORA20 applied' : 'Apply a coupon'}</Text>
                <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{coupon ? `You saved ${inr(bill.discount)}` : 'FIXORA20: 20% off your first booking'}</Text>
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
                <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{address ? `${addressText(address)} · ${phone}` : 'Tell us where to send the professional.'}</Text>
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
              <Text variant="priceLg" color={C.surface} style={{ fontSize: 24, marginTop: 3 }}>{inr(payTotal)}</Text>
            </View>
          </View>

          <Section title="How would you like to pay?">
            {methods.map((m) => {
              const on = pay === m.id;
              return (
                <View key={m.id}>
                  <Pressable onPress={() => setPay(m.id)} style={{ borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: on ? C.brandTint : C.surface, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderBottomLeftRadius: on ? 0 : radius.card, borderBottomRightRadius: on ? 0 : radius.card, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: on ? 0 : 10 }}>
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

                  {/* Expanding detail panel for the selected method */}
                  {on && (m.id === 'upi' || m.id === 'card') && (
                    <View style={{ borderWidth: 1.5, borderTopWidth: 0, borderColor: C.brand, backgroundColor: C.surface, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, padding: 14, marginBottom: 10 }}>
                      {m.id === 'upi' ? (
                        <>
                          <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>Enter your UPI ID</Text>
                          <Row style={{ borderWidth: 1.5, borderColor: /.+@.+/.test(upiId) ? C.brand : C.border, borderRadius: radius.md, height: 48, paddingHorizontal: 13, gap: 8 }}>
                            <TextInput
                              value={upiId}
                              onChangeText={setUpiId}
                              placeholder="name@okaxis"
                              placeholderTextColor={C.faint}
                              autoCapitalize="none"
                              style={{ flex: 1, fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink }}
                            />
                            {/.+@.+/.test(upiId) && <Icon name="check" size={18} color={C.success} filled />}
                          </Row>
                          <Text variant="caption" color={C.faint} style={{ marginTop: 10, marginBottom: 8 }}>or pay with an app</Text>
                          <Row style={{ gap: 8, flexWrap: 'wrap' }}>
                            {upiApps.map((a) => (
                              <Pressable key={a} onPress={() => setUpiId('aarav@ok' + a.toLowerCase().slice(0, 4))} style={{ borderWidth: 1, borderColor: C.borderStrong, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 9 }}>
                                <Text variant="small" color={C.ink2} style={{ fontFamily: 'Inter_600SemiBold' }}>{a}</Text>
                              </Pressable>
                            ))}
                          </Row>
                        </>
                      ) : (
                        <>
                          <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>Card number</Text>
                          <Row style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: radius.md, height: 48, paddingHorizontal: 13, marginBottom: 12 }}>
                            <TextInput
                              value={card.num}
                              onChangeText={(t) => setCard((c) => ({ ...c, num: t.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim() }))}
                              placeholder="1234 5678 9012 3456"
                              placeholderTextColor={C.faint}
                              keyboardType="number-pad"
                              style={{ flex: 1, fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink, letterSpacing: 1 }}
                            />
                          </Row>
                          <Row style={{ gap: 12, marginBottom: 12 }}>
                            <View style={{ flex: 1 }}>
                              <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>Expiry</Text>
                              <View style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: radius.md, height: 48, paddingHorizontal: 13, justifyContent: 'center' }}>
                                <TextInput
                                  value={card.exp}
                                  onChangeText={(t) => { const d = t.replace(/\D/g, '').slice(0, 4); setCard((c) => ({ ...c, exp: d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d })); }}
                                  placeholder="MM/YY"
                                  placeholderTextColor={C.faint}
                                  keyboardType="number-pad"
                                  style={{ fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink }}
                                />
                              </View>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>CVV</Text>
                              <View style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: radius.md, height: 48, paddingHorizontal: 13, justifyContent: 'center' }}>
                                <TextInput
                                  value={card.cvv}
                                  onChangeText={(t) => setCard((c) => ({ ...c, cvv: t.replace(/\D/g, '').slice(0, 4) }))}
                                  placeholder="•••"
                                  placeholderTextColor={C.faint}
                                  keyboardType="number-pad"
                                  secureTextEntry
                                  style={{ fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink }}
                                />
                              </View>
                            </View>
                          </Row>
                          <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 8 }}>Name on card</Text>
                          <View style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: radius.md, height: 48, paddingHorizontal: 13, justifyContent: 'center' }}>
                            <TextInput
                              value={card.name}
                              onChangeText={(t) => setCard((c) => ({ ...c, name: t }))}
                              placeholder="AARAV RAINA"
                              placeholderTextColor={C.faint}
                              autoCapitalize="characters"
                              style={{ fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink }}
                            />
                          </View>
                        </>
                      )}
                    </View>
                  )}
                </View>
              );
            })}

            <Row style={{ gap: 11, alignItems: 'flex-start', marginTop: 4 }}>
              <Icon name="shield" size={18} color={C.brand} />
              <Text variant="small" color={C.muted} style={{ flex: 1 }}>Payments run through a PCI-DSS compliant gateway. Fixora never stores your card number or UPI PIN.</Text>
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
      {!!coupon && <BillRow k="Coupon FIXORA20" v={`− ${inr(bill.discount)}`} color={C.success} />}
      <BillRow k="Taxes (GST 18%)" v={inr(bill.tax)} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.border, borderStyle: 'dashed', paddingTop: 12, marginTop: 10 }}>
        <Text variant="bodyStrong">To pay</Text>
        <Text variant="price">{inr(bill.total)}</Text>
      </Row>
      <View style={{ marginTop: 14, backgroundColor: C.brandSoft, borderRadius: radius.md, padding: 11 }}>
        <Text variant="small" color={C.brandDark}>Pay after the job is done. Price is final — no charge for materials listed as included.</Text>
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
