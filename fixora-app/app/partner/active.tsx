import React, { useState } from 'react';
import { View, Pressable, Linking } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Button, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Field } from '@/components/Field';
import { useCatalog } from '@/store/catalog';
import { initialsOf } from '@/store/profile';
import { useP } from '@/store/i18n';
import { isActiveJob, jobTitle, usePartner, usePartnerRefresh, useShareLocation, when, type MyJob } from '@/store/partner';
import { confirmAction, notify } from '@/lib/dialog';
import { inr } from '@/lib/money';

const TITLE: Record<MyJob['status'], string> = {
  confirmed: 'Job',
  assigned: 'Accepted',
  on_the_way: 'On the way',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled by the customer',
};

/** A job this worker has accepted, from setting off to getting paid. */
export default function PartnerActive() {
  usePartnerRefresh();
  const { code } = useLocalSearchParams<{ code: string }>();
  const job = usePartner((s) => s.mine.find((j) => j.code === code));
  if (!job) return <Redirect href="/partner" />;
  return <ActiveJob job={job} />;
}

const STEPS = ['Go', 'Start', 'Finish'];
const STEP_NOW: Partial<Record<MyJob['status'], number>> = { assigned: 0, on_the_way: 1, in_progress: 2 };

/** The three things to do, in order, with the one to do now standing out. */
function Steps({ now }: { now: number }) {
  const p = useP();
  return (
    <Row style={{ gap: 8, marginTop: 16 }}>
      {STEPS.map((s, i) => (
        <View key={s} accessibilityState={{ selected: i === now }} style={{ flex: 1, gap: 6 }}>
          <View style={{ height: 5, borderRadius: radius.pill, backgroundColor: i < now ? C.brandMint : i === now ? C.accent : C.dark3 }} />
          <Text variant={i === now ? 'smallStrong' : 'small'} color={i === now ? C.surface : C.onDarkFaint}>{i + 1}. {p(s)}</Text>
        </View>
      ))}
    </Row>
  );
}

function ActiveJob({ job }: { job: MyJob }) {
  const p = useP();
  const { release, setOff, start, complete, rateCustomer } = usePartner();
  const serviceById = useCatalog((s) => s.anyServiceById);
  const [busy, setBusy] = useState(false);
  const [startCode, setStartCode] = useState('');
  const [done, setDone] = useState<string[]>([]);
  const locationProblem = useShareLocation(job.status === 'on_the_way');
  const alreadyPaid = job.paymentStatus === 'paid';
  const tasks = job.items.flatMap((i) => serviceById(i.serviceId)?.included ?? []);

  const run = async (action: () => Promise<void>, failed: string) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      notify(failed, (e as Error).message);
    }
    setBusy(false);
  };

  const begin = async () => {
    await run(() => start(job.code, startCode), p("Couldn't start the job"));
    setStartCode('');
  };

  const finish = (collected: boolean) =>
    confirmAction(
      collected ? p('Did the customer pay you {amount}?', { amount: inr(job.total) }) : p('Close without payment?'),
      collected ? p('Only confirm once you have the money.') : p('{amount} will stay due and our team will follow up.', { amount: inr(job.total) }),
      collected ? p('Yes, close the job') : p('Close the job'),
      () => run(() => complete(job.code, collected), p("Couldn't close the job"))
    );

  const finishPaid = () =>
    confirmAction(p('Finish this job?'), p('The customer has already paid Fixora. Do not take any more money.'), p('Finish'), () =>
      run(() => complete(job.code, false), p("Couldn't close the job"))
    );

  // The exact spot if we have it, otherwise a search for the address.
  const directions =
    job.lat != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address ?? '')}`;

  return (
    <Screen
      bg={C.ground}
      header={
        <View style={{ backgroundColor: C.dark, paddingHorizontal: space.screen, paddingTop: 10, paddingBottom: 18 }}>
          <Row style={{ gap: 10 }}>
            <Pressable accessibilityLabel="Go back" onPress={() => router.replace('/partner')} hitSlop={10} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
              <Icon name="back" size={19} color={C.surface} />
            </Pressable>
            <Text variant="h3" color={C.surface} style={{ flex: 1 }}>{p(TITLE[job.status])}</Text>
            <View style={{ backgroundColor: C.accent, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 5 }}>
              <Text variant="caption" color={C.surface} style={{ fontFamily: 'Inter_700Bold' }}>{inr(job.payout)}</Text>
            </View>
          </Row>
          {isActiveJob(job) && <Steps now={STEP_NOW[job.status]!} />}
          {isActiveJob(job) && (
            <Row style={{ gap: 12, marginTop: 16 }}>
              <Avatar initials={initialsOf(job.customerName ?? '')} size={42} bg={C.dark2} fg={C.surface} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" color={C.surface}>{job.customerName}</Text>
                <Text variant="caption" color={C.onDarkFaint} style={{ marginTop: 2 }}>{job.address}</Text>
              </View>
              <Pressable accessibilityLabel={p('Call customer')} onPress={() => Linking.openURL(`tel:${job.customerPhone}`)} style={{ width: 46, height: 46, borderRadius: radius.pill, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="phone" size={17} color={C.surface} />
              </Pressable>
            </Row>
          )}
        </View>
      }
      footer={
        job.status === 'assigned' ? (
          <Button title={p('I am on my way')} full disabled={busy} onPress={() => run(() => setOff(job.code), p("Couldn't set off"))} />
        ) : job.status === 'on_the_way' ? (
          <Button title={p('Start work')} full disabled={busy || startCode.length !== 4} onPress={begin} />
        ) : job.status === 'in_progress' ? (
          <Button title={alreadyPaid ? p('Finish job (already paid)') : p('Collect {amount} and close', { amount: inr(job.total) })} full disabled={busy} onPress={() => (alreadyPaid ? finishPaid() : finish(true))} />
        ) : (
          <Button title={p('Back to jobs')} full onPress={() => router.replace('/partner')} />
        )
      }
      contentStyle={{ padding: space.lg, gap: 12 }}
    >
      <Card raised>
        <Text variant="h3">{jobTitle(job.items)}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 4 }}>{when(job)} · {job.code}</Text>
        {isActiveJob(job) && (
          <Button
            title={p('Show the way')}
            kind="secondary"
            full
            left={<Icon name="navigate" size={16} color={C.ink} />}
            style={{ marginTop: 14, minHeight: 44 }}
            onPress={() => Linking.openURL(directions)}
          />
        )}
      </Card>

      {job.status === 'on_the_way' && (
        <Text variant="small" color={C.muted}>
          {locationProblem ? `${p("The customer can't see you on the map:")} ${p(locationProblem)}` : p('The customer can see you on the map while this screen is open.')}
        </Text>
      )}

      {job.status === 'on_the_way' && (
        <Card raised>
          <Field label={p('Start code from the customer')} value={startCode} onChange={(t) => setStartCode(t.replace(/\D/g, '').slice(0, 4))} placeholder={p('4 digits')} keyboardType="number-pad" last />
          <Text variant="small" color={C.muted} style={{ marginTop: 11 }}>{p("Ask for it when you arrive. It's on their phone, in the Fixora app.")}</Text>
        </Card>
      )}

      {job.status === 'in_progress' && tasks.length > 0 && (
        <Card raised>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
            <Text variant="h3">{p('Work checklist')}</Text>
            <Text variant="smallStrong" color={C.brandDark}>{done.length}/{tasks.length}</Text>
          </Row>
          {tasks.map((t) => {
            const on = done.includes(t);
            return (
              <Pressable key={t} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setDone((d) => (on ? d.filter((x) => x !== t) : [...d, t]))} style={{ flexDirection: 'row', gap: 11, alignItems: 'center', paddingVertical: 9 }}>
                <View style={{ width: 21, height: 21, borderRadius: radius.sm, borderWidth: 2, borderColor: on ? C.brand : '#C3CAC3', backgroundColor: on ? C.brand : C.surface, alignItems: 'center', justifyContent: 'center' }}>
                  {on && <Icon name="check" size={12} color={C.surface} strokeWidth={3} />}
                </View>
                <Text variant="small" style={{ flex: 1, color: on ? C.muted : C.ink, textDecorationLine: on ? 'line-through' : 'none' }}>{t}</Text>
              </Pressable>
            );
          })}
        </Card>
      )}

      {job.status === 'completed' && (
        <Card raised>
          <Text variant="h3">{job.customerRating ? p('Your rating of the customer') : p('How was the customer?')}</Text>
          <Text variant="small" color={C.muted} style={{ marginTop: 3, marginBottom: 12 }}>{p('They see only their average, never who gave what.')}</Text>
          <Row style={{ gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Rate customer ${n} of 5`} disabled={busy || !!job.customerRating} hitSlop={4} onPress={() => run(() => rateCustomer(job.code, n), p("Couldn't save the rating"))} style={{ padding: 4 }}>
                <Icon name="star" size={30} color={n <= (job.customerRating ?? 0) ? C.warn : C.borderStrong} filled />
              </Pressable>
            ))}
          </Row>
        </Card>
      )}

      {job.status !== 'cancelled' && (
        <Card raised>
          <Text variant="h3" style={{ marginBottom: 12 }}>{p('Payment')}</Text>
          <Row style={{ justifyContent: 'space-between', marginBottom: 9 }}>
            <Text variant="small" color={C.ink2}>{p('Customer pays')}</Text>
            <Text variant="small" color={C.ink2}>{inr(job.total)}{alreadyPaid ? ` · ${p('paid online')}` : job.status === 'completed' ? ` · ${job.paymentStatus === 'collected' ? p('collected') : p('still due')}` : ''}</Text>
          </Row>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.border, borderStyle: 'dashed', paddingTop: 11 }}>
            <Text variant="bodyStrong">{p('You earn')}</Text>
            <Text variant="price">{inr(job.payout)}{job.tip ? ` + ${p('{amount} tip', { amount: inr(job.tip) })}` : ''}</Text>
          </Row>
        </Card>
      )}

      {job.status === 'assigned' && (
        <LinkButton
          title={p("I can't do this job")}
          onPress={() =>
            confirmAction(p('Give this job back?'), p('It goes back to other professionals.'), p('Give it back'), () =>
              run(() => release(job.code), p("Couldn't give the job back"))
            )
          }
        />
      )}
      {job.status === 'in_progress' && !alreadyPaid && <LinkButton title={p("Customer didn't pay")} onPress={() => finish(false)} />}
    </Screen>
  );
}

function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ alignSelf: 'center', padding: 10 }}>
      <Text variant="smallStrong" color={C.danger}>{title}</Text>
    </Pressable>
  );
}
