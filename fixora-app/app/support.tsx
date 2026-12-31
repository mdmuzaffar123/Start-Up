import React, { useCallback, useState } from 'react';
import { View, Pressable, TextInput, Linking } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { isLoggedIn, useAuth } from '@/store/auth';
import { bookingTitle, useBooking } from '@/store/booking';
import { messagesApi, type Ticket } from '@/store/messages';
import { jobTitle, usePartner } from '@/store/partner';
import { useP } from '@/store/i18n';
import { backToPartner } from '@/components/Partner';
import { formatMoment } from '@/lib/slots';

const TOPICS = ['Booking & reschedule', 'Payments & refunds', 'Service quality', 'Professional’s conduct', 'Warranty claim', 'Account & privacy', 'Something else'];

const FAQ = [
  { q: 'How does the 30-day service guarantee work?', a: 'If the same problem comes back within 30 days, send us a “Warranty claim” request here with your booking and we will arrange a free revisit.' },
  { q: 'Can I cancel or move a booking for free?', a: 'Yes, until your professional sets off. After that the booking can no longer be changed in the app.' },
  { q: 'When do I get my refund?', a: 'Wallet payments come back to your wallet at once. Online payments go back the way you paid, usually in 5 to 7 working days.' },
  { q: 'How do I get an invoice?', a: 'Open My bookings, choose the completed visit and tap “Download invoice”.' },
];

const PRO_TOPICS = ['A job', 'My money', 'A customer', 'My profile or skills', 'My safety', 'Something else'];

const PRO_FAQ = [
  { q: 'Why am I not getting jobs?', a: 'Check that you are online and that your phone shares its location. In "My work area" you can also travel further for jobs.' },
  { q: 'When do I get my money?', a: 'When a customer pays you cash, you have it already. When they pay online, we send your part to the bank account or UPI ID in your profile.' },
  { q: "What if I can't go to a job?", a: 'Open the job and tap "I can\'t do this job". Do it early, so someone else can go.' },
  { q: "What if the customer doesn't pay?", a: 'Finish the job with "Customer didn\'t pay". Our team will follow up with them.' },
  { q: 'Why do I owe Fixora money?', a: "When you take cash, it includes Fixora's share. Pay it from the Earnings page." },
];

/** Help for customers, or with `?for=professionals` for the people who do the work. */
export default function Support() {
  const params = useLocalSearchParams<{ topic?: string; for?: string }>();
  const pro = params.for === 'professionals';
  const p = useP(); // only professionals' texts have Hindi so far
  const say = pro ? p : (text: string) => text;
  const topics = pro ? PRO_TOPICS : TOPICS;
  const faq = pro ? PRO_FAQ : FAQ;
  useAuth((s) => s.token); // re-render on login and logout
  const loggedIn = isLoggedIn();
  const booked = useBooking((s) => s.bookings) ?? [];
  const jobs = usePartner((s) => s.mine);
  const about = pro
    ? jobs.map((j) => ({ id: j.code, label: `${jobTitle(j.items)} · ${j.code}` }))
    : booked.map((b) => ({ id: b.code, label: `${bookingTitle(b)} · ${b.code}` }));
  const [topic, setTopic] = useState<string | null>(topics.find((t) => t === params.topic) ?? null);
  const [code, setCode] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    if (loggedIn) messagesApi.tickets().then(setTickets, () => {});
  }, [loggedIn]);
  useFocusEffect(load);
  useFocusEffect(useCallback(() => { if (pro) usePartner.getState().refresh(); }, [pro]));

  const send = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await messagesApi.ask({ topic: topic!, message: message.trim(), bookingCode: code });
      setMessage('');
      setTopic(null);
      setCode(null);
      setNotice({ ok: true, text: say('Sent. We will reply here and in your notifications.') });
      load();
    } catch (e) {
      setNotice({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  return (
    <Screen edges={['top']} header={<Header title={pro ? p('Help centre') : 'Help & support'} onBack={pro ? backToPartner : undefined} />} contentStyle={{ padding: space.lg, gap: 12 }}>
      <Card raised>
        <Text variant="h3" style={{ marginBottom: 4 }}>{say('Send us a message')}</Text>
        <Text variant="small" color={C.muted} style={{ marginBottom: 13 }}>{say('What is it about?')}</Text>
        <Chips options={topics.map((t) => ({ id: t, label: say(t) }))} value={topic} onChange={setTopic} />
        {!!topic && !loggedIn && <Button title={say('Log in to send it')} full style={{ marginTop: 14 }} onPress={() => router.push('/login')} />}
        {!!topic && loggedIn && (
          <>
            {about.length > 0 && (
              <>
                <Text variant="small" color={C.muted} style={{ marginTop: 16, marginBottom: 9 }}>{pro ? p('Which job? (optional)') : 'Which booking? (optional)'}</Text>
                <Chips options={about.slice(0, 4)} value={code} onChange={setCode} />
              </>
            )}
            <TextInput
              accessibilityLabel={say('Your message')}
              value={message}
              onChangeText={setMessage}
              maxLength={2000}
              placeholder={say('Tell us what happened')}
              placeholderTextColor={C.faint}
              multiline
              style={{ marginVertical: 14, borderWidth: 1.5, borderColor: C.border, borderRadius: radius.card, padding: 12, fontFamily: 'Inter_400Regular', fontSize: 14, color: C.ink, minHeight: 96, textAlignVertical: 'top' }}
            />
            <Button title={busy ? say('Sending…') : say('Send')} full disabled={busy || message.trim().length < 5} onPress={send} />
          </>
        )}
        {!!notice && <Text variant="small" color={notice.ok ? C.success : C.danger} style={{ marginTop: 12 }}>{notice.text}</Text>}
      </Card>

      {tickets.length > 0 && (
        <Card raised>
          <Text variant="h3" style={{ marginBottom: 6 }}>{say('Your requests')}</Text>
          {tickets.map((t) => (
            <View key={t.id} style={{ paddingVertical: 12, borderTopWidth: 1, borderColor: C.hairline }}>
              <Row style={{ justifyContent: 'space-between', gap: 10 }}>
                <Text variant="smallStrong" style={{ flex: 1 }}>{say(t.topic)}{t.bookingCode ? ` · ${t.bookingCode}` : ''}</Text>
                <Text variant="caption" color={t.status === 'answered' ? C.success : C.muted}>{t.status === 'answered' ? say('Answered') : say('Waiting')}</Text>
              </Row>
              <Text variant="small" color={C.ink2} style={{ marginTop: 4 }}>{t.message}</Text>
              {!!t.reply && (
                <View style={{ marginTop: 9, backgroundColor: C.brandTint, borderRadius: radius.md, padding: 11 }}>
                  <Text variant="small" color={C.brandDark}>Fixora: {t.reply}</Text>
                </View>
              )}
              <Text variant="caption" color={C.faint} style={{ marginTop: 6 }}>{formatMoment(t.createdAt)}</Text>
            </View>
          ))}
        </Card>
      )}

      <Card raised>
        <Text variant="h3" style={{ marginBottom: 4 }}>{say('Common questions')}</Text>
        {faq.map((f, i) => (
          <Pressable key={f.q} accessibilityRole="button" onPress={() => setOpen(open === f.q ? null : f.q)} style={{ paddingVertical: 13, borderBottomWidth: i < faq.length - 1 ? 1 : 0, borderColor: C.hairline }}>
            <Row style={{ gap: 12 }}>
              <Text variant="small" style={{ flex: 1, fontFamily: 'Inter_500Medium' }}>{say(f.q)}</Text>
              <View style={{ transform: [{ rotate: open === f.q ? '90deg' : '0deg' }] }}><Icon name="chevron" size={16} color={C.hint} /></View>
            </Row>
            {open === f.q && <Text variant="small" color={C.muted} style={{ marginTop: 8 }}>{say(f.a)}</Text>}
          </Pressable>
        ))}
      </Card>

      <Card style={{ backgroundColor: C.dangerSoft, borderWidth: 1.5, borderColor: C.dangerEdge }}>
        <Row style={{ gap: 12, alignItems: 'flex-start' }}>
          <Icon name="shield" size={20} color={C.danger} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{pro ? p('In danger during a job?') : 'In danger during a visit?'}</Text>
            <Text variant="small" color="#7A2A24" style={{ marginTop: 4, marginBottom: 12 }}>{say("Call 112, India's emergency number, first. Then tell us here.")}</Text>
            <Button title={say('Call 112')} full style={{ backgroundColor: C.danger, minHeight: 44 }} onPress={() => Linking.openURL('tel:112')} />
          </View>
        </Row>
      </Card>
    </Screen>
  );
}

function Chips({ options, value, onChange }: { options: { id: string; label: string }[]; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(on ? null : o.id)} style={{ borderWidth: 1.5, borderColor: on ? C.brand : C.borderStrong, backgroundColor: on ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 9 }}>
            <Text variant="small" color={on ? C.brandDark : C.ink2}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
