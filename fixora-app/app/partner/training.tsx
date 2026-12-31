import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { color as C, radius } from '@/theme/tokens';
import { Button, Card, Row, Text } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { PartnerPage } from '@/components/Partner';
import { useP } from '@/store/i18n';
import { LESSONS, usePartner } from '@/store/partner';
import { notify } from '@/lib/dialog';

const TEXT: Record<(typeof LESSONS)[number], { icon: IconName; title: string; points: string[] }> = {
  app: {
    icon: 'briefcase',
    title: 'Getting jobs',
    points: ['Go online when you want to work. New jobs show up on the Jobs page.', 'You see your pay before you accept.', "Accept only if you can reach on time. If you can't go, give the job back early."],
  },
  arrive: {
    icon: 'pin',
    title: 'Reaching the customer',
    points: ['Press "I am on my way" when you leave. The customer then sees you on the map.', 'At the door, say your name and that you are from Fixora.', "Ask for the 4-digit start code before you begin. No code, no work."],
  },
  customer: {
    icon: 'chat',
    title: 'Working in their home',
    points: ['Look at the problem first and tell the customer what you will do.', 'Do only the work in the booking. For more work, ask them to book it in the app.', 'Clean up, and show the finished work before you leave.'],
  },
  safety: {
    icon: 'shield',
    title: 'Staying safe',
    points: ['Turn off the power or water before you touch wiring or pipes.', 'If you feel unsafe, leave at once. Your safety comes before any job.', 'In danger, call 112. Then tell us from the Help centre.'],
  },
  money: {
    icon: 'rupee',
    title: 'Money',
    points: ['Take only the amount the app shows. If it says already paid, take nothing.', "Cash you collect includes Fixora's share. Pay that share from the Earnings page.", 'Tips are all yours.'],
  },
};

export default function Training() {
  const p = useP();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async (lesson: string) => {
    setBusy(true);
    try {
      await usePartner.getState().finishLesson(lesson);
      const done = usePartner.getState().me!.trainingDone;
      setOpen(LESSONS.find((l) => !done.includes(l)) ?? null);
    } catch (e) {
      notify(p("Couldn't save"), (e as Error).message);
    }
    setBusy(false);
  };

  return (
    <PartnerPage title={p('Training')}>
      {(me) => (
        <>
          <Text variant="body" color={C.ink2}>{p('Five short lessons. Each takes about a minute.')}</Text>
          {LESSONS.map((id) => {
            const { icon, title, points } = TEXT[id];
            const done = me.trainingDone.includes(id);
            return (
              <Card key={id} pad={0}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === id }} onPress={() => setOpen(open === id ? null : id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, minHeight: 62 }}>
                  <Icon name={icon} size={21} color={C.brandDark} />
                  <Text variant="h3" style={{ flex: 1 }}>{p(title)}</Text>
                  {done && (
                    <View accessibilityLabel={p('Done')} style={{ width: 24, height: 24, borderRadius: radius.pill, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="check" size={13} color={C.surface} strokeWidth={2.8} />
                    </View>
                  )}
                  <View style={{ transform: [{ rotate: open === id ? '90deg' : '0deg' }] }}><Icon name="chevron" size={16} color={C.hint} /></View>
                </Pressable>
                {open === id && (
                  <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 13 }}>
                    {points.map((text, i) => (
                      <Row key={text} style={{ gap: 12, alignItems: 'flex-start' }}>
                        <View style={{ width: 24, height: 24, borderRadius: radius.pill, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                          <Text variant="smallStrong" color={C.brandDark}>{i + 1}</Text>
                        </View>
                        <Text variant="body" style={{ flex: 1, fontSize: 15, lineHeight: 23 }}>{p(text)}</Text>
                      </Row>
                    ))}
                    {!done && <Button title={p('I understand')} full disabled={busy} style={{ marginTop: 4 }} onPress={() => finish(id)} />}
                  </View>
                )}
              </Card>
            );
          })}
        </>
      )}
    </PartnerPage>
  );
}
