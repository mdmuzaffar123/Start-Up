import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Redirect, router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Text, Card, Row, Button, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { isLoggedIn, useAuth } from '@/store/auth';
import { initialsOf } from '@/store/profile';
import { jobTitle, jobsToDo, usePartner, usePartnerRefresh, useShareLocation, type MyJob, type OpenJob, type Partner } from '@/store/partner';
import { notify } from '@/lib/dialog';
import { formatSlot } from '@/lib/slots';
import { inr } from '@/lib/money';

/** Sends each visitor to the right place: login, registration, waiting, or the dashboard. */
export default function PartnerHome() {
  usePartnerRefresh();
  useAuth((s) => s.token); // re-render on login and logout
  const { me, error, refresh } = usePartner();

  if (!isLoggedIn()) {
    return (
      <Notice
        title="Work with Fixora"
        text="Log in with your mobile number to register as a professional or see your jobs."
        action="Log in"
        onPress={() => router.push({ pathname: '/login', params: { next: 'partner' } })}
      />
    );
  }
  if (me === undefined) {
    return error ? (
      <Notice title="Couldn't load your jobs" text={error} action="Try again" onPress={refresh} />
    ) : (
      <Notice title="Loading…" text="" />
    );
  }
  if (me === null) return <Redirect href="/partner/register" />;
  if (me.status === 'rejected') {
    return <Notice title="We couldn't approve your account" text="Contact support if you think this is a mistake." action="Contact support" onPress={() => router.push('/support')} />;
  }
  if (me.status === 'pending') {
    return (
      <Notice title="We're checking your details" text={`Thanks, ${me.name.split(' ')[0]}. Our team will call you to verify your ID. You'll see jobs here once you're approved.`} action="Check again" onPress={refresh}>
        {__DEV__ && (
          <Button title="Dev: approve me" kind="secondary" onPress={() => usePartner.getState().devApprove().catch((e) => notify("Couldn't approve", e.message))} />
        )}
      </Notice>
    );
  }
  return <Dashboard me={me} />;
}

function Notice({ title, text, action, onPress, children }: { title: string; text: string; action?: string; onPress?: () => void; children?: React.ReactNode }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.ground, padding: space.xxl, justifyContent: 'center', gap: 16 }}>
      <StatusBar style="dark" />
      <Text variant="h1" center>{title}</Text>
      {!!text && <Text variant="body" center color={C.muted}>{text}</Text>}
      {!!action && <Button title={action} full onPress={onPress} />}
      {children}
      <Pressable onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'center', padding: 8 }}>
        <Text variant="smallStrong" color={C.brandDark}>Go to the customer app</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const STAGE: Partial<Record<MyJob['status'], string>> = { assigned: 'Accepted', on_the_way: 'On the way', in_progress: 'In progress' };

function Dashboard({ me }: { me: Partner }) {
  const insets = useSafeAreaInsets();
  const { open, mine, earnings, error, setOnline } = usePartner();
  const categories = useCatalog((s) => s.categories);
  const [switching, setSwitching] = useState(false);
  const locationProblem = useShareLocation(me.online);
  const [next, ...later] = jobsToDo(mine);
  const trades = me.trades.map((t) => categories.find((c) => c.slug === t)?.label ?? t).join(', ');

  const toggle = async () => {
    setSwitching(true);
    await setOnline(!me.online).catch((e) => notify("Couldn't update", e.message));
    setSwitching(false);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.dark }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: C.dark, paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 18 }}>
        <Row style={{ gap: 12, marginBottom: 16 }}>
          <Avatar initials={initialsOf(me.name)} size={42} bg={C.accent} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" color={C.surface} style={{ fontSize: 15 }}>{me.name}</Text>
            <Text variant="caption" color={C.onDarkFaint} numberOfLines={1} style={{ marginTop: 2 }}>{trades}</Text>
          </View>
          <Pressable accessibilityLabel="Customer app" onPress={() => router.replace('/(tabs)')} style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: C.dark2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="home" size={18} color={C.surface} />
          </Pressable>
        </Row>

        <View style={{ backgroundColor: C.dark2, borderRadius: radius.card, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" color={C.surface}>{me.online ? 'You are online' : 'You are offline'}</Text>
            <Text variant="caption" color={me.online ? C.brandMint : C.onDarkFaint} style={{ marginTop: 3 }}>
              {me.online ? 'New jobs show up below' : 'Go online to see new jobs'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: me.online }}
            accessibilityLabel="Go online"
            disabled={switching}
            onPress={toggle}
            style={{ width: 54, height: 31, borderRadius: radius.pill, backgroundColor: me.online ? C.brand : '#3A403B', justifyContent: 'center', opacity: switching ? 0.6 : 1 }}
          >
            <View style={{ width: 25, height: 25, borderRadius: radius.pill, backgroundColor: C.surface, marginLeft: me.online ? 26 : 3 }} />
          </Pressable>
        </View>
      </View>

      <ScrollView style={{ backgroundColor: C.ground }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: insets.bottom + 20, gap: 12 }}>
        {!!error && (
          <View style={{ backgroundColor: C.warnSoft, borderRadius: radius.card, padding: 13 }}>
            <Text variant="small" color={C.warnInk}>{error}</Text>
          </View>
        )}

        {!!locationProblem && (
          <Text variant="small" color={C.muted}>We can't sort jobs by distance: {locationProblem}</Text>
        )}

        <Pressable accessibilityLabel="View earnings" onPress={() => router.push('/partner/earnings')}>
          <Row style={{ gap: 12 }}>
            <View style={{ flex: 1, backgroundColor: C.brandDark, borderRadius: radius.card, padding: 15 }}>
              <Text variant="caption" color={C.brandMint}>Earned today</Text>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: C.surface, marginTop: 4 }}>{inr(earnings?.today ?? 0)}</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: C.surface, borderRadius: radius.card, padding: 15 }}>
              <Text variant="caption" color={C.muted}>This week</Text>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: C.ink, marginTop: 4 }}>{inr(earnings?.week ?? 0)}</Text>
            </View>
          </Row>
        </Pressable>

        {next && (
          <Card raised style={{ borderWidth: 1.5, borderColor: C.accent }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <Text variant="overline" color={C.accentInk}>{next.status === 'assigned' ? 'Next job' : STAGE[next.status]!}</Text>
              <Text variant="price" style={{ fontSize: 15 }}>{inr(next.payout)}</Text>
            </Row>
            <Text variant="bodyStrong" style={{ fontSize: 15 }}>{jobTitle(next.items)}</Text>
            <Text variant="small" color={C.muted} style={{ marginTop: 5 }}>{formatSlot(next)} · {next.area}</Text>
            <Button title="Open job" kind="accent" full style={{ marginTop: 14, minHeight: 44 }} onPress={() => openMine(next)} />
          </Card>
        )}

        <Card raised>
          <Text variant="h3" style={{ marginBottom: 6 }}>New jobs{open.length ? ` (${open.length})` : ''}</Text>
          {open.length === 0 && (
            <Text variant="small" color={C.muted} style={{ paddingVertical: 8 }}>
              {me.online ? 'No new jobs right now. This list updates by itself.' : 'You are offline.'}
            </Text>
          )}
          {open.map((j) => (
            <JobRow key={j.code} job={j} onPress={() => router.push({ pathname: '/partner/job', params: { code: j.code } })} />
          ))}
        </Card>

        {later.length > 0 && (
          <Card raised>
            <Text variant="h3" style={{ marginBottom: 6 }}>Your schedule</Text>
            {later.map((j) => <JobRow key={j.code} job={j} onPress={() => openMine(j)} />)}
          </Card>
        )}

        <Card raised>
          <Row style={{ gap: 10 }}>
            {[
              { value: earnings?.rating ? earnings.rating.toFixed(1) : '–', label: 'Rating' },
              { value: String(earnings?.jobsDone ?? 0), label: 'Jobs done' },
            ].map((s) => (
              <View key={s.label} style={{ flex: 1, backgroundColor: C.ground, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18 }}>{s.value}</Text>
                <Text variant="caption" center color={C.muted} style={{ marginTop: 3 }}>{s.label}</Text>
              </View>
            ))}
          </Row>
          <Button title="View earnings" kind="secondary" full style={{ marginTop: 14, minHeight: 46 }} onPress={() => router.push('/partner/earnings')} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const openMine = (j: MyJob) => router.push({ pathname: '/partner/active', params: { code: j.code } });

function JobRow({ job, onPress }: { job: OpenJob; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderColor: C.hairline }}>
      <View style={{ flex: 1 }}>
        <Text variant="smallStrong">{jobTitle(job.items)}</Text>
        <Text variant="caption" color={C.muted} style={{ marginTop: 3 }}>{formatSlot(job)}</Text>
        <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{job.area}{job.distanceKm != null ? ` · ${job.distanceKm} km away` : ''}</Text>
      </View>
      <Text variant="price" style={{ fontSize: 15 }}>{inr(job.payout)}</Text>
      <Icon name="chevron" size={16} color={C.hint} />
    </Pressable>
  );
}
