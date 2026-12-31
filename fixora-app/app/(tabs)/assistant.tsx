import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect, type Href } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useAuth } from '@/store/auth';
import { activeBooking, useBooking } from '@/store/booking';
import { refreshMoney } from '@/store/payment';
import { ask, type Answer, type AnswerButton, type Command } from '@/lib/assistant';

type Msg = { id: number; from: 'me'; text: string } | ({ id: number; from: 'ai'; update?: boolean } & Answer);

const LIVE_MS = 10000;
const THINKING_MS = 650; // long enough to see that it is answering
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const CHIPS = {
  live: ['Where is my professional?', 'Change the time', 'How can I pay?', 'Refund status'],
  quiet: ['AC service price', 'Any offers?', 'Refund status', 'Talk to a human'],
};

export default function Assistant() {
  const token = useAuth((s) => s.token);
  // A new conversation for each person: nobody sees the last one's messages after logging out.
  return <Chat key={token ?? 'guest'} />;
}

function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(true);
  const [waiting, setWaiting] = useState<string[]>([]); // sent while it was still answering
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const nextId = useRef(1);
  const alive = useRef(true);
  const bookings = useBooking((s) => s.bookings);
  const live = !!activeBooking(bookings);

  const add = (m: { from: 'me'; text: string } | ({ from: 'ai'; update?: boolean } & Answer)) => {
    if (alive.current) setMsgs((all) => [...all, { ...m, id: nextId.current++ } as Msg]);
  };

  /** Ask the server and show its answer. */
  const answer = useCallback(async (body: Parameters<typeof ask>[0], update = false) => {
    setBusy(true);
    try {
      const [a] = await Promise.all([ask(body), wait(THINKING_MS)]);
      if (a.changed) await refreshQuietly();
      add({ from: 'ai', update, ...a });
    } catch (e) {
      add({ from: 'ai', text: (e as Error).message, buttons: 'command' in body ? [{ label: 'Try again', href: null, command: body.command }] : [], expecting: null, changed: false });
    }
    if (alive.current) setBusy(false);
  }, []);

  useEffect(() => {
    alive.current = true;
    answer({ command: { name: 'hello' } });
    return () => { alive.current = false; };
  }, [answer]);

  // --- Live updates: say so when a professional accepts, sets off, starts or finishes

  const seen = useRef<Map<string, string> | null>(null);
  const [focused, setFocused] = useState(false);
  const look = () => new Map((useBooking.getState().bookings ?? []).map((b) => [b.code, b.status]));

  /** After something the assistant did itself: its own answer already says what changed. */
  const refreshQuietly = async () => {
    seen.current = null;
    await refreshMoney();
    seen.current = look();
  };

  useFocusEffect(useCallback(() => {
    setFocused(true);
    const { refresh } = useBooking.getState();
    refresh();
    const id = setInterval(refresh, LIVE_MS);
    return () => {
      setFocused(false);
      clearInterval(id);
    };
  }, []));

  useEffect(() => {
    if (!focused || !bookings) return;
    const now = look();
    const before = seen.current;
    if (!before) {
      if (!busy) seen.current = now;
      return;
    }
    seen.current = now;
    const changed = [...now].find(([code, status]) => before.has(code) && before.get(code) !== status);
    if (changed) answer({ command: { name: 'status', code: changed[0] } }, true);
  }, [bookings, focused, busy, answer]);

  // --- Talking

  const lastAnswer = msgs.findLast((m) => m.from === 'ai');

  const say = (text: string, expecting: Command | null) => {
    add({ from: 'me', text });
    answer({ message: text, expecting });
  };

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setInput('');
    if (busy) setWaiting((w) => [...w, t]);
    else say(t, lastAnswer?.from === 'ai' ? lastAnswer.expecting : null);
  };

  // Next in line. It was sent before the latest answer showed, so it can't be a reply to
  // it: a hurried "yes" must not agree to a question nobody had seen yet.
  useEffect(() => {
    if (busy || !waiting.length) return;
    setWaiting(waiting.slice(1));
    say(waiting[0], null);
  }, [busy, waiting]);

  const press = (b: AnswerButton) => {
    if (b.command) {
      if (busy) return;
      add({ from: 'me', text: b.label });
      answer({ command: b.command as Command });
    } else if (b.href?.startsWith('tel:')) Linking.openURL(b.href);
    else if (b.href) router.push(b.href as Href);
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
            <Text variant="caption" color={C.muted}>{live ? 'Following your booking live' : 'Automatic answers, any time'}</Text>
          </Row>
        </View>
        <Pressable accessibilityLabel="Message support" onPress={() => router.push('/support')} style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="headset" size={20} color={C.brandDark} />
        </Pressable>
      </Row>

      {/* "padding" on Android too: it only adds what the keyboard still covers. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={8}>
        <ScrollView
          ref={scroller}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space.lg, gap: 10 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
        >
          {msgs.map((m) => <Bubble key={m.id} msg={m} current={m === lastAnswer && !busy} onPress={press} />)}
          {busy && <Thinking />}
          {waiting.map((text, i) => <Bubble key={`waiting-${i}`} msg={{ id: 0, from: 'me', text }} current={false} onPress={press} />)}
        </ScrollView>

        <View style={{ backgroundColor: C.surface, borderTopWidth: 1, borderColor: C.border }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingTop: 10 }}>
            {(live ? CHIPS.live : CHIPS.quiet).map((c) => (
              <Pressable key={c} accessibilityRole="button" onPress={() => send(c)} style={{ borderWidth: 1, borderColor: C.brandEdge, backgroundColor: C.brandTint, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 7 }}>
                <Text variant="small" color={C.brandDark}>{c}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Row style={{ padding: 12, gap: 10, alignItems: 'flex-end' }}>
            <TextInput
              accessibilityLabel="Your message"
              value={input}
              onChangeText={setInput}
              placeholder="Type in English or Hindi…"
              placeholderTextColor={C.faint}
              maxLength={500}
              returnKeyType="send"
              submitBehavior="submit"
              onSubmitEditing={() => send(input)}
              style={{ flex: 1, minWidth: 0, minHeight: 44, backgroundColor: C.sunken, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, fontFamily: 'Inter_400Regular', fontSize: 15, color: C.ink }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              onPress={() => send(input)}
              style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: input.trim() ? C.brand : C.borderStrong, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="navigate" size={20} color={C.surface} />
            </Pressable>
          </Row>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Bubble({ msg: m, current, onPress }: { msg: Msg; current: boolean; onPress: (b: AnswerButton) => void }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a]);
  const mine = m.from === 'me';
  // Choices belong to the latest question. Links to screens keep working.
  const buttons = m.from === 'ai' ? m.buttons.filter((b) => current || b.href) : [];
  return (
    <Animated.View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <View
        style={{
          backgroundColor: mine ? C.brand : C.surface,
          borderRadius: 16,
          borderBottomRightRadius: mine ? 4 : 16,
          borderBottomLeftRadius: mine ? 16 : 4,
          borderWidth: mine ? 0 : 1,
          borderColor: C.line,
          paddingHorizontal: 14,
          paddingVertical: 11,
        }}
      >
        {m.from === 'ai' && m.update && (
          <Row style={{ gap: 6, marginBottom: 4 }}>
            <View style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: C.accent }} />
            <Text variant="caption" color={C.accentInk} style={{ fontFamily: 'Inter_600SemiBold' }}>Just now</Text>
          </Row>
        )}
        <Text variant="body" color={mine ? C.surface : C.ink}>{m.text}</Text>
      </View>
      {buttons.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {buttons.map((b) => (
            <Pressable key={b.label} accessibilityRole="button" onPress={() => onPress(b)} style={({ pressed }) => ({ borderWidth: 1.5, borderColor: C.brand, backgroundColor: pressed ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 })}>
              <Text variant="smallStrong" color={C.brandDark}>{b.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

/** Three dots that bounce while an answer is on its way. */
function Thinking() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <Row accessibilityLabel="Typing" style={{ alignSelf: 'flex-start', gap: 5, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 16, borderBottomLeftRadius: 4, paddingHorizontal: 15, height: 42 }}>
      {[0, 1, 2].map((i) => {
        const at = 0.1 + i * 0.18;
        return (
          <Animated.View
            key={i}
            style={{
              width: 7, height: 7, borderRadius: 999, backgroundColor: C.brand,
              opacity: a.interpolate({ inputRange: [0, at, at + 0.18, at + 0.36, 1], outputRange: [0.35, 0.35, 1, 0.35, 0.35] }),
              transform: [{ translateY: a.interpolate({ inputRange: [0, at, at + 0.18, at + 0.36, 1], outputRange: [0, 0, -5, 0, 0] }) }],
            }}
          />
        );
      })}
    </Row>
  );
}
