import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius } from '@/theme/tokens';
import { Card, Text } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { PartnerPage } from '@/components/Partner';
import { useAuth } from '@/store/auth';
import { useP } from '@/store/i18n';
import { profileSteps } from '@/store/partner';

/** What is done and what is left. */
export default function CompleteProfile() {
  const p = useP();
  const user = useAuth((s) => s.user);
  return (
    <PartnerPage title={p('Complete profile')}>
      {(me) => {
        const steps = [
          { label: me.status === 'approved' ? 'ID checked by our team' : 'Our team will call you to check your ID', done: me.status === 'approved', go: null },
          ...profileSteps(me, user),
        ];
        const done = steps.filter((s) => s.done).length;
        return (
          <>
            <Card>
              <Text variant="h3">{p('{done} of {all} done', { done, all: steps.length })}</Text>
              <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: C.sunken, marginTop: 12, overflow: 'hidden' }}>
                <View style={{ width: `${(done / steps.length) * 100}%`, height: 8, backgroundColor: C.brand }} />
              </View>
            </Card>
            <Card pad={0}>
              {steps.map((s, i) => (
                <Pressable key={s.label} accessibilityRole={s.go ? 'button' : undefined} disabled={!s.go} onPress={() => s.go && router.push(s.go)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, minHeight: 60, borderTopWidth: i ? 1 : 0, borderColor: C.hairline }}>
                  <View accessibilityLabel={s.done ? p('Done') : p('Not done yet')} style={{ width: 26, height: 26, borderRadius: radius.pill, borderWidth: s.done ? 0 : 2, borderColor: C.borderStrong, backgroundColor: s.done ? C.brand : C.surface, alignItems: 'center', justifyContent: 'center' }}>
                    {s.done && <Icon name="check" size={14} color={C.surface} strokeWidth={2.8} />}
                  </View>
                  <Text variant="body" style={{ flex: 1, fontSize: 15 }}>{p(s.label)}</Text>
                  {!!s.go && <Icon name="chevron" size={16} color={C.hint} />}
                </Pressable>
              ))}
            </Card>
          </>
        );
      }}
    </PartnerPage>
  );
}
