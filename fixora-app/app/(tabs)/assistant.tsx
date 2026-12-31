import React, { useRef, useState } from 'react';
import { View, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router, type Href } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { isLoggedIn } from '@/store/auth';
import { useProfile } from '@/store/profile';
import { activeBooking, bookingTitle, isChangeable, useBooking } from '@/store/booking';
import type { Booking } from '@/lib/bookings';
import { formatSlot } from '@/lib/slots';
import { inr } from '@/lib/money';

type Msg = { id: number; from: 'ai' | 'me' } & Reply;

const CHIPS = ['Where is my professional?', 'Reschedule my booking', 'Refund status', 'Talk to a human'];

const STATUS: Record<Booking['status'], string> = {
  confirmed: "we're still finding a professional",
  assigned: 'a professional has accepted it',
  on_the_way: 'your professional is on the way',
  in_progress: 'the work is under way',
  completed: 'the job is complete',
  cancelled: 'it was cancelled',
};

type Reply = { text: string; action?: { label: string; href: Href } };

/** Answers from the customer's own bookings, by keyword. Anything else goes to the support team. */
function reply(input: string): Reply {
  const q = input.toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));
  const bookings = useBooking.getState().bookings;
  const support: Reply['action'] = { label: 'Message support', href: '/support' };

  if (has('human', 'agent', 'support', 'complain', 'person')) return { text: 'Send our team a message and a person will reply in the app.', action: support };
  if (!isLoggedIn()) return { text: 'Log in first, so I can look at your bookings.', action: { label: 'Log in', href: '/login' } };

  const next = activeBooking(bookings);
  if (has('refund', 'money back')) {
    const refunded = bookings?.find((b) => b.paymentStatus === 'refunded');
    return refunded
      ? { text: `${inr(refunded.total)} for ${refunded.code} was refunded. ${refunded.paymentMethod === 'wallet' ? "It's in your Fixora wallet." : 'Banks usually take 5 to 7 working days.'}`, action: refunded.paymentMethod === 'wallet' ? { label: 'Open wallet', href: '/wallet' } : support }
      : { text: "I can't see any refunds on your account. If you're expecting one, tell our team.", action: support };
  }
  if (has('reschedul', 'change', 'move', 'time', 'cancel')) {
    if (!next) return { text: "You don't have an upcoming booking." };
    if (!isChangeable(next)) return { text: `${next.code} can't be changed any more, because ${STATUS[next.status]}.`, action: support };
    return { text: `${bookingTitle(next)} is on ${formatSlot(next)}. You can move or cancel it for free until your professional sets off.`, action: { label: 'My bookings', href: '/(tabs)/bookings' } };
  }
  if (has('where', 'track', 'professional', 'when', 'booking', 'late', 'status')) {
    if (!next) return { text: "You don't have an upcoming booking.", action: { label: 'Browse services', href: '/(tabs)' } };
    const eta = next.proLocation?.etaMinutes;
    return {
      text: `${bookingTitle(next)} (${next.code}, ${formatSlot(next)}): ${STATUS[next.status]}${eta ? `, about ${eta} min away` : ''}.${next.proPhone ? ` You can call ${next.proName} from the tracking screen.` : ''}`,
      action: { label: 'Track', href: { pathname: '/track', params: { code: next.code } } },
    };
  }
  if (has('pay', 'price', 'invoice', 'wallet')) return { text: 'You can pay online, from your wallet, or after the visit. Invoices are under your completed bookings.', action: { label: 'My bookings', href: '/(tabs)/bookings' } };
  return { text: 'I can help with tracking, rescheduling, payments and refunds. For anything else, our team will help.', action: support };
}

export default function Assistant() {
  const name = useProfile((s) => s.name).split(' ')[0];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const greeting: Msg = { id: 0, from: 'ai', text: `Hi${name ? ` ${name}` : ''} 👋 I can check your booking, help you move it, or look up a refund. What do you need?` };

  const send = async (text: string) => {
    const t = text.trim();
    if (!t) return;
    const base = msgs.length;
    setMsgs((m) => [...m, { id: base + 1, from: 'me', text: t }]);
    setInput('');
    await useBooking.getState().refresh();
    setMsgs((m) => [...m, { id: base + 2, from: 'ai', ...reply(t) }]);
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.ground }}>
      <StatusBar style="dark" />
      <Row style={{ backgroundColor: C.surface, paddingHorizontal: space.screen, paddingTop: 8, paddingBottom: 14, gap: 12, borderBottomWidth: 1, borderColor: C.hairline }}>
        <View style={{ width: 42, height: 42, borderRadius: radius.pill, backgroundColor: C.brandDark, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="sparkle" size={22} color={C.brandMint} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="h3">Fixora Assistant</Text>
          <Row style={{ gap: 6, marginTop: 2 }}>
            <View style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: C.success }} />
            <Text variant="caption" color={C.muted}>Automatic replies, any time</Text>
          </Row>
        </View>
        <Pressable accessibilityLabel="Message support" onPress={() => router.push('/support')} style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="headset" size={20} color={C.brandDark} />
        </Pressable>
      </Row>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ padding: space.lg, gap: 10 }} showsVerticalScrollIndicator={false}>
          {[greeting, ...msgs].map((m) => (
            <View
              key={m.id}
              style={{
                alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start',
                maxWidth: '84%',
                backgroundColor: m.from === 'me' ? C.brand : C.surface,
                borderRadius: 16,
                borderBottomRightRadius: m.from === 'me' ? 4 : 16,
                borderBottomLeftRadius: m.from === 'me' ? 16 : 4,
                borderWidth: m.from === 'me' ? 0 : 1,
                borderColor: C.line,
                paddingHorizontal: 14,
                paddingVertical: 11,
              }}
            >
              <Text variant="body" color={m.from === 'me' ? C.surface : C.ink}>{m.text}</Text>
              {m.action && (
                <Pressable accessibilityRole="button" onPress={() => router.push(m.action!.href)} style={{ marginTop: 9 }}>
                  <Text variant="smallStrong" color={C.brandDark}>{m.action.label} →</Text>
                </Pressable>
              )}
            </View>
          ))}

          {msgs.length === 0 && (
            <View style={{ gap: 8, marginTop: 6 }}>
              {CHIPS.map((c) => (
                <Pressable key={c} onPress={() => send(c)} style={{ alignSelf: 'flex-start', borderWidth: 1.5, borderColor: C.brandEdge, backgroundColor: C.brandTint, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 }}>
                  <Text variant="small" color={C.brandDark} style={{ fontFamily: 'Inter_600SemiBold' }}>{c}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Pressable onPress={() => router.push('/support')} style={{ marginTop: 6, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: radius.card, padding: 14, flexDirection: 'row', gap: 11, alignItems: 'center' }}>
            <Icon name="headset" size={20} color={C.accentInk} />
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">Prefer a human?</Text>
              <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>Message the Fixora team</Text>
            </View>
            <Icon name="chevron" size={16} color={C.hint} />
          </Pressable>
        </ScrollView>

        <Row style={{ backgroundColor: C.surface, borderTopWidth: 1, borderColor: C.border, padding: 12, gap: 10, alignItems: 'flex-end' }}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask anything…"
            placeholderTextColor={C.faint}
            multiline
            onSubmitEditing={() => send(input)}
            style={{ flex: 1, maxHeight: 100, minHeight: 44, backgroundColor: C.sunken, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: 'Inter_400Regular', fontSize: 15, color: C.ink }}
          />
          <Pressable
            accessibilityLabel="Send"
            onPress={() => send(input)}
            style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: input.trim() ? C.brand : C.borderStrong, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="navigate" size={20} color={C.surface} />
          </Pressable>
        </Row>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
