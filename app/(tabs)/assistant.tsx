import React, { useRef, useState } from 'react';
import { View, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';

type Msg = { id: number; from: 'ai' | 'me'; text: string };

const GREETING: Msg[] = [
  { id: 1, from: 'ai', text: "Hi Aarav 👋 I'm the Fixora Assistant. I can track your booking, reschedule, start a refund, or connect you to a human. What do you need?" },
];

const CHIPS = ['Where is my professional?', 'Reschedule my booking', 'Refund status', 'Talk to a human'];

// Canned, context-aware replies so the chat behaves realistically offline.
function reply(input: string): string {
  const q = input.toLowerCase();
  if (q.includes('where') || q.includes('track') || q.includes('professional') || q.includes('pro'))
    return "Rohit Kumar is on the way for your Deep cleaning (FIX-2A7K41) — about 12 minutes away. I'll alert you when he's at your gate. Want me to open live tracking?";
  if (q.includes('reschedul') || q.includes('change') || q.includes('time'))
    return "Sure. Your next slot is Wed 31 Dec, 11:00 AM. Reschedules are free until 2 hours before. Which day and time suit you better?";
  if (q.includes('refund') || q.includes('money') || q.includes('cancel'))
    return "Your refund of ₹899 for the cancelled pest-control slot was credited to your Fixora wallet on 19 Dec. Anything else about payments?";
  if (q.includes('human') || q.includes('agent') || q.includes('call') || q.includes('support'))
    return "Connecting you to a Fixora support agent now — average wait is under 60 seconds. You can keep this chat open while you wait.";
  if (q.includes('not') && (q.includes('pick') || q.includes('answer') || q.includes('respond')))
    return "Sorry Rohit isn't answering. I've pinged him and looped in our service centre. If he doesn't respond in 2 minutes we'll reassign a nearby pro at no extra cost. Want me to start a reassignment now?";
  return "Got it — I've noted that. I can help with tracking, rescheduling, refunds, or a human agent. Could you tell me a bit more?";
}

export default function Assistant() {
  const [msgs, setMsgs] = useState<Msg[]>(GREETING);
  const [input, setInput] = useState('');
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const base = msgs.length;
    setMsgs((m) => [...m, { id: base + 1, from: 'me', text: t }]);
    setInput('');
    setTimeout(() => {
      setMsgs((m) => [...m, { id: base + 2, from: 'ai', text: reply(t) }]);
      scroller.current?.scrollToEnd({ animated: true });
    }, 450);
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
            <Text variant="caption" color={C.muted}>AI · replies instantly, 24×7</Text>
          </Row>
        </View>
        <Pressable accessibilityLabel="Call support" onPress={() => router.push('/support')} style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="headset" size={20} color={C.brandDark} />
        </Pressable>
      </Row>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ padding: space.lg, gap: 10 }} showsVerticalScrollIndicator={false}>
          {msgs.map((m) => (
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
            </View>
          ))}

          {msgs.length <= 1 && (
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
              <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>Connect to the Fixora service centre</Text>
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
