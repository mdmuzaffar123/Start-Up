import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Redirect, router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Field } from '@/components/Field';
import { Checkbox } from '@/components/Checkbox';
import { useCatalog } from '@/store/catalog';
import { isLoggedIn } from '@/store/auth';
import { useProfile } from '@/store/profile';
import { useP } from '@/store/i18n';
import { usePartner } from '@/store/partner';
import { LangSwitch } from '@/components/Partner';
import { notify } from '@/lib/dialog';

/**
 * Worker (professional) registration. Saved as "pending" until the Fixora team has
 * checked the person's ID and approves them (`python -m app.admin` in the backend).
 * Only the last 4 Aadhaar digits are asked for: the law restricts storing the rest.
 */
export default function Register() {
  const p = useP();
  const categories = useCatalog((s) => s.categories);
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [exp, setExp] = useState('');
  const [pincode, setPincode] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [trades, setTrades] = useState<string[]>([]);
  const [policeConsent, setPoliceConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggleTrade = (slug: string) =>
    setTrades((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug]));

  const canSubmit =
    !!profile.phone &&
    name.trim().length > 2 &&
    trades.length > 0 &&
    /^[1-9]\d{5}$/.test(pincode) &&
    aadhaar.length === 4 &&
    policeConsent &&
    terms;

  if (!isLoggedIn()) return <Redirect href="/partner" />;

  const submit = async () => {
    setBusy(true);
    try {
      await usePartner.getState().register({
        name: name.trim(),
        trades,
        experienceYears: Number(exp || 0),
        pincode,
        aadhaarLast4: aadhaar,
        consent: true,
      });
      router.replace('/partner');
    } catch (e) {
      notify(p("Couldn't register"), (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top']}
      header={<Header title={p('Register')} right={<LangSwitch />} onBack={() => router.replace('/(tabs)')} />}
      footer={
        <Button title={busy ? p('Sending…') : p('Register')} full disabled={!canSubmit || busy} onPress={submit} />
      }
    >
      <View style={{ backgroundColor: C.brandDark, paddingHorizontal: space.screen, paddingVertical: 18, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="shield" size={20} color={C.surface} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" color={C.surface}>{p("You aren't registered yet")}</Text>
          <Text variant="caption" color={C.brandMint} style={{ marginTop: 2 }}>
            {p('Fill this in once. We check every professional, to keep customers and workers safe.')}
          </Text>
        </View>
      </View>

      <Card raised style={{ margin: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 14 }}>{p('Your details')}</Text>
        <Field label={p('Full name (as on ID)')} value={name} onChange={setName} placeholder="Rohit Kumar" />
        {profile.phone ? (
          <Field label={p('Mobile number')} value={profile.phone} onChange={() => {}} editable={false} />
        ) : (
          <Button title={p('Add your mobile number')} kind="secondary" full style={{ marginBottom: 16 }} onPress={() => router.push({ pathname: '/login', params: { link: 'phone' } })} />
        )}
        <Field label={p('Years of experience')} value={exp} onChange={(t) => setExp(t.replace(/[^0-9]/g, '').slice(0, 2))} placeholder="6" keyboardType="number-pad" last />
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 6 }}>{p('What work do you do?')}</Text>
        <Text variant="caption" color={C.faint} style={{ marginBottom: 12 }}>{p('Pick one or more. You only get jobs you are approved for.')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {categories.map((c) => {
            const on = trades.includes(c.slug);
            return (
              <Pressable key={c.slug} onPress={() => toggleTrade(c.slug)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1.5, borderColor: on ? C.brand : C.borderStrong, backgroundColor: on ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Icon name={c.icon} size={15} color={on ? C.brand : C.muted} strokeWidth={1.7} />
                <Text variant="small" color={on ? C.brandDark : C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{p(c.label)}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 14 }}>{p('Work area and identity')}</Text>
        <Field label={p('Your work pincode')} value={pincode} onChange={(t) => setPincode(t.replace(/[^0-9]/g, '').slice(0, 6))} placeholder="201309" keyboardType="number-pad" />
        <Field label={p('Last 4 digits of your Aadhaar')} value={aadhaar} onChange={(t) => setAadhaar(t.replace(/\D/g, '').slice(0, 4))} placeholder="9012" keyboardType="number-pad" last />
        <Text variant="caption" color={C.faint} style={{ marginTop: 11 }}>
          {p("We'll call you to check your ID and photo. Never send your full Aadhaar number or an OTP to anyone.")}
        </Text>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 8 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 14 }}>{p('Your agreement')}</Text>
        <Checkbox checked={policeConsent} onToggle={() => setPoliceConsent((v) => !v)} label={p('Agree to a background check')}>
          {p('I agree to a police and background check before my first job.')}
        </Checkbox>
        <View style={{ height: 14 }} />
        <Checkbox checked={terms} onToggle={() => setTerms((v) => !v)} label={p('Agree to the terms and conditions')}>
          {p('I have read and agree to:')}{' '}
          <Text variant="smallStrong" accessibilityRole="link" color={C.brandDark} onPress={() => router.push({ pathname: '/terms', params: { for: 'professionals' } })}>{p('Terms and Conditions for professionals')}</Text>
          {', '}
          <Text variant="smallStrong" accessibilityRole="link" color={C.brandDark} onPress={() => router.push('/privacy')}>{p('Privacy policy')}</Text>
        </Checkbox>
      </Card>

      <Text variant="caption" color={C.faint} style={{ paddingHorizontal: space.xxl, textAlign: 'center' }}>
        {p("You'll see jobs in this app once you're approved.")}
      </Text>
    </Screen>
  );
}
