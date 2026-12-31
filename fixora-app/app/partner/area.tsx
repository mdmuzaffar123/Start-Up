import React, { useState } from 'react';
import { router } from 'expo-router';
import { color as C } from '@/theme/tokens';
import { Button, Card, Text } from '@/components/ui';
import { Field } from '@/components/Field';
import { Choices, PartnerPage, backToPartner } from '@/components/Partner';
import { useCatalog } from '@/store/catalog';
import { useP } from '@/store/i18n';
import { tradeNames, usePartner, type Partner } from '@/store/partner';
import { notify } from '@/lib/dialog';

export default function WorkArea() {
  const p = useP();
  return <PartnerPage title={p('My work area')}>{(me) => <Form me={me} />}</PartnerPage>;
}

function Form({ me }: { me: Partner }) {
  const p = useP();
  const categories = useCatalog((s) => s.categories);
  const [pincode, setPincode] = useState(me.pincode);
  const [km, setKm] = useState(me.travelKm);
  const [years, setYears] = useState(String(me.experienceYears));
  const [busy, setBusy] = useState(false);
  const ok = /^[1-9]\d{5}$/.test(pincode) && years !== '' && Number(years) <= 60;

  const save = async () => {
    setBusy(true);
    try {
      await usePartner.getState().change({ pincode, travelKm: km, experienceYears: Number(years) });
      backToPartner();
    } catch (e) {
      notify(p("Couldn't save"), (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <Card>
        <Text variant="h3" style={{ marginBottom: 12 }}>{p('How far will you go for a job?')}</Text>
        <Choices options={[5, 10, 15, 25].map((id) => ({ id, label: `${id} km` }))} value={km} onChange={setKm} />
      </Card>
      <Card>
        <Field label={p('Your work pincode')} value={pincode} onChange={(t) => setPincode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" />
        <Field label={p('Years of experience')} value={years} onChange={(t) => setYears(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" last />
      </Card>
      <Card>
        <Text variant="smallStrong" color={C.muted}>{p('Your work')}</Text>
        <Text variant="bodyStrong" style={{ marginTop: 5 }}>{tradeNames(me, categories)}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 5 }}>
          {p('We check every skill before you get jobs for it.')}{' '}
          <Text variant="smallStrong" accessibilityRole="link" color={C.brandDark} onPress={() => router.push({ pathname: '/support', params: { for: 'professionals', topic: 'My profile or skills' } })}>{p('Ask us to change it')}</Text>
        </Text>
      </Card>
      <Button title={busy ? p('Saving…') : p('Save')} full disabled={!ok || busy} onPress={save} />
    </>
  );
}
