import React, { useState } from 'react';
import { View } from 'react-native';
import { color as C } from '@/theme/tokens';
import { Button, Card, Row, Text } from '@/components/ui';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { PartnerPage, backToPartner } from '@/components/Partner';
import { useP } from '@/store/i18n';
import { usePartner, type Partner } from '@/store/partner';
import { notify } from '@/lib/dialog';

export default function BankDetails() {
  const p = useP();
  return <PartnerPage title={p('Bank and tax details')}>{(me) => <Form me={me} />}</PartnerPage>;
}

const code = (t: string, max: number) => t.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, max);
const digits = (t: string) => t.replace(/\D/g, '').slice(0, 18);

function Form({ me }: { me: Partner }) {
  const p = useP();
  const saved = me.bank;
  const [upi, setUpi] = useState(saved?.upi ?? '');
  const [name, setName] = useState(saved?.accountName || me.name);
  const [number, setNumber] = useState('');
  const [again, setAgain] = useState('');
  const [ifsc, setIfsc] = useState(saved?.ifsc ?? '');
  const [pan, setPan] = useState('');
  const [gstin, setGstin] = useState(saved?.gstin ?? '');
  const [busy, setBusy] = useState(false);

  // Leaving these empty keeps the saved ones, which this screen only knows the end of.
  const keepsNumber = !number && !!saved?.accountLast4;
  const hasAccount = keepsNumber || !!number;

  const problem = () => {
    if (upi.trim() && !/^[a-z0-9._-]{2,}@[a-z][a-z0-9]+$/i.test(upi.trim())) return p('Please check your UPI ID. It looks like name@bank.');
    if (number && (number.length < 9 || number !== again)) return p("The two account numbers don't match.");
    if (hasAccount && !name.trim()) return p('Please enter the name on the account.');
    if ((hasAccount || ifsc) && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return p('Please check the IFSC code. It has 11 letters and digits.');
    if (ifsc && !hasAccount) return p('Please enter your account number.');
    if (!hasAccount && !upi.trim()) return p('Add a UPI ID or a bank account.');
    if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) return p('Please check your PAN. It looks like ABCDE1234F.');
    if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(gstin)) return p('Please check your GST number. It has 15 letters and digits.');
    return null;
  };

  const save = async () => {
    const wrong = problem();
    if (wrong) return notify(p('One more thing'), wrong);
    setBusy(true);
    try {
      await usePartner.getState().saveBank({
        accountName: hasAccount ? name.trim() : '',
        accountNumber: keepsNumber ? null : number,
        ifsc: hasAccount ? ifsc : '',
        upi: upi.trim(),
        pan: !pan && saved?.panLast4 ? null : pan,
        gstin,
      });
      backToPartner();
    } catch (e) {
      notify(p("Couldn't save"), (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <Row style={{ gap: 10, alignItems: 'flex-start', paddingHorizontal: 4 }}>
        <Icon name="lock" size={17} color={C.brandDark} />
        <Text variant="small" color={C.ink2} style={{ flex: 1 }}>{p('We send your money here. Fixora will never ask for your PIN, OTP or card number.')}</Text>
      </Row>

      <Card>
        <Text variant="h3" style={{ marginBottom: 12 }}>{p('UPI (easiest)')}</Text>
        <Field label={p('UPI ID')} value={upi} onChange={setUpi} placeholder="name@bank" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" last />
      </Card>

      <Card>
        <Text variant="h3" style={{ marginBottom: 12 }}>{p('Or a bank account')}</Text>
        <Field label={p('Name on the account')} value={name} onChange={setName} />
        <Field label={p('Account number')} value={number} onChange={(t) => setNumber(digits(t))} placeholder={saved?.accountLast4 ? p('Saved, ends in {end}', { end: saved.accountLast4 }) : ''} keyboardType="number-pad" autoComplete="off" />
        {!!number && <Field label={p('Account number again')} value={again} onChange={(t) => setAgain(digits(t))} keyboardType="number-pad" autoComplete="off" />}
        <Field label={p('IFSC code')} value={ifsc} onChange={(t) => setIfsc(code(t, 11))} placeholder="SBIN0001234" autoCapitalize="characters" autoCorrect={false} last />
      </Card>

      <Card>
        <Text variant="h3">{p('PAN and GST')}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 3, marginBottom: 12 }}>{p('Only if you have them.')}</Text>
        <Field label="PAN" value={pan} onChange={(t) => setPan(code(t, 10))} placeholder={saved?.panLast4 ? p('Saved, ends in {end}', { end: saved.panLast4 }) : 'ABCDE1234F'} autoCapitalize="characters" autoCorrect={false} />
        <Field label="GST" value={gstin} onChange={(t) => setGstin(code(t, 15))} placeholder="09ABCDE1234F1Z5" autoCapitalize="characters" autoCorrect={false} last />
      </Card>

      <View><Button title={busy ? p('Saving…') : p('Save')} full disabled={busy} onPress={save} /></View>
    </>
  );
}
