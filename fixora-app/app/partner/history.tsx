import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { color as C } from '@/theme/tokens';
import { Card, Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { PartnerPage } from '@/components/Partner';
import { useP } from '@/store/i18n';
import { isActiveJob, jobTitle, usePartner, when } from '@/store/partner';
import { inr } from '@/lib/money';

export default function JobHistory() {
  const p = useP();
  const over = usePartner((s) => s.mine)
    .filter((j) => !isActiveJob(j))
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  return (
    <PartnerPage title={p('Job history')}>
      {() => over.length === 0 ? (
        <Text variant="body" center color={C.muted} style={{ paddingTop: 50 }}>{p('Jobs you finish will show up here.')}</Text>
      ) : (
        <Card pad={0}>
          {over.map((j, i) => {
            const done = j.status === 'completed';
            return (
              <Pressable key={j.code} accessibilityRole="button" onPress={() => router.push({ pathname: '/partner/active', params: { code: j.code } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderTopWidth: i ? 1 : 0, borderColor: C.hairline }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{jobTitle(j.items)}</Text>
                  <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{when(j)}</Text>
                  <Text variant="small" color={done ? C.success : C.danger}>{done ? p('Completed') : p('Cancelled')}{j.rating ? ` · ${j.rating} ★` : ''}</Text>
                </View>
                {done && <Text variant="price">{inr(j.payout + j.tip)}</Text>}
                <Icon name="chevron" size={16} color={C.hint} />
              </Pressable>
            );
          })}
        </Card>
      )}
    </PartnerPage>
  );
}
