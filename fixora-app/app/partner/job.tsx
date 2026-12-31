import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';
import { useP } from '@/store/i18n';
import { usePartner, when } from '@/store/partner';
import { notify } from '@/lib/dialog';
import { inr } from '@/lib/money';

/** An open job, before accepting it. */
export default function PartnerJob() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const serviceById = useCatalog((s) => s.anyServiceById);
  const p = useP();
  const [busy, setBusy] = useState(false);
  // Keep showing the job we opened, even if a refresh drops it from the list.
  const [job] = useState(() => usePartner.getState().open.find((j) => j.code === code));
  if (!job) return <Redirect href="/partner" />;

  const accept = async () => {
    setBusy(true);
    try {
      await usePartner.getState().accept(job.code);
      router.replace({ pathname: '/partner/active', params: { code: job.code } });
    } catch (e) {
      notify(p("Couldn't accept this job"), (e as Error).message);
      router.back();
    }
  };

  return (
    <Screen
      header={<Header title={p('New job')} />}
      footer={
        <Row style={{ gap: 10 }}>
          <Button title={p('Not now')} kind="secondary" style={{ width: 118 }} onPress={() => router.back()} />
          <Button title={busy ? p('Please wait…') : p('Accept this job')} kind="accent" disabled={busy} style={{ flex: 1, minHeight: 52 }} onPress={accept} />
        </Row>
      }
      contentStyle={{ padding: space.lg, gap: 12 }}
    >
      <Card raised style={{ alignItems: 'center' }}>
        <Text variant="small" color={C.muted}>{p('You earn')}</Text>
        <Text variant="priceLg" style={{ marginTop: 3 }}>{inr(job.payout)}</Text>
        <Text variant="bodyStrong" style={{ marginTop: 12 }}>{when(job)}</Text>
      </Card>

      <Card raised>
        <Row style={{ gap: 11, alignItems: 'flex-start' }}>
          <Icon name="pin" size={17} color={C.muted} />
          <View style={{ flex: 1 }}>
            <Text variant="smallStrong">{job.area}{job.distanceKm != null ? ` · ${p('{km} km away', { km: job.distanceKm })}` : ''}</Text>
            <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>{p("You'll see the full address and phone number when you accept.")}</Text>
          </View>
        </Row>
      </Card>

      {job.items.map((item, i) => {
        const service = serviceById(item.serviceId);
        return (
          <Card raised key={i}>
            <Text variant="h3">{item.qty > 1 ? `${item.qty} × ` : ''}{item.name}</Text>
            <Text variant="small" color={C.muted} style={{ marginTop: 3, marginBottom: 12 }}>
              {[item.package, service?.durationLabel].filter(Boolean).join(' · ')}
            </Text>
            {service?.included.map((s) => (
              <Row key={s} style={{ alignItems: 'flex-start', gap: 10, marginBottom: 11 }}>
                <Icon name="check" size={16} color={C.brand} filled />
                <Text variant="small" color={C.ink2} style={{ flex: 1 }}>{s}</Text>
              </Row>
            ))}
          </Card>
        );
      })}
    </Screen>
  );
}
