import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Redirect, router } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Button, Row, Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { LangSwitch } from '@/components/Partner';
import { PartnerWelcome } from '@/components/PartnerWelcome';
import { useAccount, useAccountRefresh } from '@/store/account';
import { isLoggedIn, useAuth } from '@/store/auth';
import { useP } from '@/store/i18n';
import { jobTitle, jobsToDo, profileSteps, usePartner, usePartnerRefresh, useShareLocation, when, type MyJob, type OpenJob, type Partner } from '@/store/partner';
import { notify } from '@/lib/dialog';
import { inr } from '@/lib/money';

/** Sends each visitor to the right place: welcome, registration, waiting, or their jobs. */
export default function PartnerHome() {
  usePartnerRefresh();
  useAuth((s) => s.token); // re-render on login and logout
  const p = useP();
  const { me, error, refresh } = usePartner();

  if (!isLoggedIn()) return <PartnerWelcome />;
  if (me === undefined) {
    return error ? (
      <Notice title={p("Couldn't load your jobs")} text={p(error)} action={p('Try again')} onPress={refresh} />
    ) : (
      <Notice title={p('Loading…')} text="" />
    );
  }
  if (me === null) return <Redirect href="/partner/register" />;
  if (me.status === 'rejected') {
    return (
      <Notice
        title={p("We couldn't approve your account")}
        text={p('Contact support if you think this is a mistake.')}
        action={p('Contact support')}
        onPress={() => router.push({ pathname: '/support', params: { for: 'professionals' } })}
      />
    );
  }
  return <Jobs me={me} />;
}

function Notice({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  const p = useP();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.surface, padding: space.xxl, justifyContent: 'center', gap: 16 }}>
      <StatusBar style="dark" />
      <Text variant="h1" center>{title}</Text>
      {!!text && <Text variant="body" center color={C.muted}>{text}</Text>}
      {!!action && <Button title={action} full onPress={onPress} />}
      <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'center', padding: 12 }}>
        <Text variant="smallStrong" color={C.brandDark}>{p('Go to the customer app')}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function Jobs({ me }: { me: Partner }) {
  useAccountRefresh();
  const p = useP();
  const { open, mine, earnings, error, setOnline } = usePartner();
  const unread = useAccount((s) => s.account?.unread ?? 0);
  const user = useAuth((s) => s.user);
  const [switching, setSwitching] = useState(false);
  const locationProblem = useShareLocation(me.online);
  const [next, ...later] = jobsToDo(mine);
  const left = profileSteps(me, user).filter((s) => !s.done).length;
  const waiting = me.status === 'pending';

  const toggle = async () => {
    setSwitching(true);
    await setOnline(!me.online).catch((e) => notify(p("Couldn't update"), e.message));
    setSwitching(false);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.surface }}>
      <StatusBar style="dark" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screen, paddingTop: 12, paddingBottom: 28 }}>
        <Row style={{ gap: 10, marginBottom: 18 }}>
          <Text variant="h1" numberOfLines={1} style={{ flex: 1 }}>{p('Hello, {name}', { name: me.name.split(' ')[0] })}</Text>
          <LangSwitch />
          <Pressable accessibilityRole="button" accessibilityLabel={p('Notifications')} hitSlop={6} onPress={() => router.push('/notifications')} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bell" size={23} color={C.ink} />
            {unread > 0 && <View style={{ position: 'absolute', top: 7, right: 8, width: 9, height: 9, borderRadius: radius.pill, backgroundColor: C.accent }} />}
          </Pressable>
        </Row>

        {waiting ? <Waiting /> : (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: me.online }}
            accessibilityLabel={p('Go online')}
            disabled={switching}
            onPress={toggle}
            style={{ backgroundColor: me.online ? C.brand : C.sunken, borderRadius: radius.sheet, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: switching ? 0.6 : 1 }}
          >
            <View style={{ flex: 1 }}>
              <Text variant="h2" color={me.online ? C.surface : C.ink}>{me.online ? p('You are online') : p('You are offline')}</Text>
              <Text variant="small" color={me.online ? '#D5F2E8' : C.muted} style={{ marginTop: 3 }}>{me.online ? p('Tap to stop getting jobs') : p('Tap to start getting jobs')}</Text>
            </View>
            <View style={{ width: 58, height: 34, borderRadius: radius.pill, backgroundColor: me.online ? C.brandMint : C.borderStrong, justifyContent: 'center', paddingHorizontal: 4 }}>
              <View style={{ width: 26, height: 26, borderRadius: radius.pill, backgroundColor: C.surface, alignSelf: me.online ? 'flex-end' : 'flex-start' }} />
            </View>
          </Pressable>
        )}

        {earnings && (
          <Pressable accessibilityRole="button" accessibilityLabel={p('View earnings')} onPress={() => router.push('/partner/earnings')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58, borderBottomWidth: 1, borderColor: C.line }}>
            <Text variant="body" color={C.muted}>{p('Today')}</Text>
            <Text variant="price">{inr(earnings.today)}</Text>
            <View style={{ flex: 1 }} />
            <Text variant="small" color={C.muted}>{p('This week')} {inr(earnings.week)}</Text>
            <Icon name="chevron" size={16} color={C.hint} />
          </Pressable>
        )}

        {!!error && <Text variant="small" color={C.warnInk} style={{ backgroundColor: C.warnSoft, borderRadius: radius.card, padding: 13, marginTop: 14 }}>{p(error)}</Text>}

        {left > 0 && !next && (
          <Pressable accessibilityRole="button" onPress={() => router.push('/partner/details')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.accentSoft, borderRadius: radius.card, paddingHorizontal: 14, minHeight: 50, marginTop: 14 }}>
            <Icon name="edit" size={17} color={C.accentInk} />
            <Text variant="bodyStrong" color={C.accentInk} style={{ flex: 1 }}>{p('Complete your profile')}</Text>
            <Text variant="small" color={C.accentInk}>{p('{n} left', { n: left })}</Text>
            <Icon name="chevron" size={16} color={C.accentInk} />
          </Pressable>
        )}

        {next && (
          <View style={{ borderWidth: 1.5, borderColor: C.accent, borderRadius: radius.sheet, padding: 16, marginTop: 16 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <Text variant="smallStrong" color={C.accentInk}>{next.status === 'assigned' ? p('Next job') : next.status === 'on_the_way' ? p('On the way') : p('In progress')}</Text>
              <Text variant="price">{inr(next.payout)}</Text>
            </Row>
            <Text variant="h3">{jobTitle(next.items)}</Text>
            <Text variant="body" color={C.muted} style={{ marginTop: 5 }}>{when(next)}</Text>
            <Text variant="body" color={C.muted}>{next.area}</Text>
            <Button title={p('Open job')} kind="accent" full style={{ marginTop: 14 }} onPress={() => openMine(next)} />
          </View>
        )}

        {!waiting && (
          <>
            <Text variant="h2" style={{ marginTop: 26, marginBottom: 4 }}>{p('New jobs')}{open.length ? ` (${open.length})` : ''}</Text>
            {open.length === 0 && (
              <View style={{ alignItems: 'center', gap: 10, paddingVertical: 34 }}>
                <Icon name="briefcase" size={38} color={C.hint} strokeWidth={1.4} />
                <Text variant="body" center color={C.muted}>{me.online ? p('No new jobs right now. They will show up here by themselves.') : p('Go online to see new jobs.')}</Text>
              </View>
            )}
            {open.map((j) => <JobRow key={j.code} job={j} onPress={() => router.push({ pathname: '/partner/job', params: { code: j.code } })} />)}
            {!!locationProblem && <Text variant="small" color={C.muted} style={{ marginTop: 12 }}>{p("We can't sort jobs by distance:")} {p(locationProblem)}</Text>}
          </>
        )}

        {later.length > 0 && (
          <>
            <Text variant="h2" style={{ marginTop: 26, marginBottom: 4 }}>{p('Your next jobs')}</Text>
            {later.map((j) => <JobRow key={j.code} job={j} onPress={() => openMine(j)} />)}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Registered, but our team hasn't checked them yet. */
function Waiting() {
  const p = useP();
  return (
    <View style={{ backgroundColor: C.brandTint, borderRadius: radius.sheet, padding: 18, gap: 8 }}>
      <Text variant="h2">{p("We're checking your details")}</Text>
      <Text variant="body" color={C.ink2}>{p("Our team will call you to check your ID. You'll see jobs here after that.")}</Text>
      <Button title={p('Check again')} kind="secondary" full style={{ marginTop: 8 }} onPress={() => usePartner.getState().refresh()} />
      {__DEV__ && (
        <Button title="Dev: approve me" kind="secondary" full onPress={() => usePartner.getState().devApprove().catch((e) => notify("Couldn't approve", e.message))} />
      )}
    </View>
  );
}

const openMine = (j: MyJob) => router.push({ pathname: '/partner/active', params: { code: j.code } });

function JobRow({ job, onPress }: { job: OpenJob; onPress: () => void }) {
  const p = useP();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" style={{ fontSize: 15 }}>{jobTitle(job.items)}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{when(job)}</Text>
        <Text variant="small" color={C.muted}>{job.area}{job.distanceKm != null ? ` · ${p('{km} km away', { km: job.distanceKm })}` : ''}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text variant="price">{inr(job.payout)}</Text>
        <Text style={{ fontFamily: font.medium, fontSize: 11, color: C.muted }}>{p('You earn')}</Text>
      </View>
      <Icon name="chevron" size={16} color={C.hint} />
    </Pressable>
  );
}
