import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { color as C } from '@/theme/tokens';
import { Avatar, Button, Card, Row, Text } from '@/components/ui';
import { Checkbox } from '@/components/Checkbox';
import { Field } from '@/components/Field';
import { PartnerPage } from '@/components/Partner';
import { useP } from '@/store/i18n';
import { initialsOf } from '@/store/profile';
import { usePartner, type Partner } from '@/store/partner';
import { confirmAction, notify } from '@/lib/dialog';
import { formatPhone } from '@/lib/auth';

const MAX_HELPERS = 5; // the server has the final say
const STATUS = { pending: 'Being checked', approved: 'Checked', rejected: 'Not approved' } as const;

/** People this professional brings along to a job. */
export default function Team() {
  const p = useP();
  return (
    <PartnerPage title={p('My team')}>
      {(me) => (
        <>
          <Text variant="body" color={C.ink2}>{p('Do you bring someone to help you? Add them here. We call and check them first. Bring them to a job only after we say yes.')}</Text>
          {me.helpers.length > 0 && <List me={me} />}
          {me.helpers.length < MAX_HELPERS && <Add />}
        </>
      )}
    </PartnerPage>
  );
}

function List({ me }: { me: Partner }) {
  const p = useP();
  const remove = (h: Partner['helpers'][number]) =>
    confirmAction(p('Remove {name}?', { name: h.name }), p('You can add them again later.'), p('Remove'), () => {
      usePartner.getState().removeHelper(h.id).catch((e) => notify(p("Couldn't remove"), e.message));
    });
  return (
    <Card pad={0}>
      {me.helpers.map((h, i) => (
        <Row key={h.id} style={{ gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: C.hairline }}>
          <Avatar initials={initialsOf(h.name)} size={42} bg={C.brandSoft} fg={C.brandDark} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{h.name}</Text>
            <Text variant="small" color={C.muted}>{formatPhone(h.phone)}</Text>
            <Text variant="smallStrong" color={h.status === 'approved' ? C.success : h.status === 'rejected' ? C.danger : C.warn}>{p(STATUS[h.status])}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${p('Remove')} ${h.name}`} hitSlop={8} onPress={() => remove(h)} style={{ padding: 8 }}>
            <Text variant="smallStrong" color={C.danger}>{p('Remove')}</Text>
          </Pressable>
        </Row>
      ))}
    </Card>
  );
}

function Add() {
  const p = useP();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    try {
      await usePartner.getState().addHelper(name.trim(), `+91${phone}`);
      setName('');
      setPhone('');
      setAgreed(false);
    } catch (e) {
      notify(p("Couldn't add them"), (e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Card>
      <Text variant="h3" style={{ marginBottom: 12 }}>{p('Add a helper')}</Text>
      <Field label={p('Their full name')} value={name} onChange={setName} />
      <Field label={p('Their mobile number')} value={phone} onChange={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))} prefix="+91" keyboardType="number-pad" />
      <Checkbox checked={agreed} onToggle={() => setAgreed((v) => !v)} label={p('They agreed to this')}>
        {p('They know I am giving Fixora their name and number, and that Fixora will check them.')}
      </Checkbox>
      <Button title={busy ? p('Please wait…') : p('Add')} full disabled={busy || !agreed || name.trim().length < 3 || !/^[6-9]\d{9}$/.test(phone)} style={{ marginTop: 16 }} onPress={add} />
    </Card>
  );
}
