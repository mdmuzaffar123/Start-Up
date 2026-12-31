import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Redirect, router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Field } from '@/components/Field';
import { useCatalog } from '@/store/catalog';
import { isLoggedIn } from '@/store/auth';
import { useProfile } from '@/store/profile';
import { usePartner } from '@/store/partner';
import { notify } from '@/lib/dialog';

/**
 * Worker (professional) registration. Saved as "pending" until the Fixora team has
 * checked the person's ID and approves them (`python -m app.admin` in the backend).
 * Only the last 4 Aadhaar digits are asked for: the law restricts storing the rest.
 */
export default function Register() {
  const categories = useCatalog((s) => s.categories);
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [exp, setExp] = useState('');
  const [pincode, setPincode] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [trades, setTrades] = useState<string[]>([]);
  const [policeConsent, setPoliceConsent] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggleTrade = (slug: string) =>
    setTrades((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug]));

  const canSubmit =
    name.trim().length > 2 &&
    trades.length > 0 &&
    /^[1-9]\d{5}$/.test(pincode) &&
    aadhaar.length === 4 &&
    policeConsent &&
    privacy;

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
      notify("Couldn't register", (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top']}
      header={<Header title="Join as a professional" onBack={() => router.replace('/(tabs)')} />}
      footer={
        <Button title={busy ? 'Sending…' : 'Register'} full disabled={!canSubmit || busy} onPress={submit} />
      }
    >
      <View style={{ backgroundColor: C.brandDark, paddingHorizontal: space.screen, paddingVertical: 18, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="shield" size={20} color={C.surface} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" color={C.surface}>Every Fixora pro is verified</Text>
          <Text variant="caption" color={C.brandMint} style={{ marginTop: 2 }}>
            ID, police and skill checks keep customers and genuine workers safe.
          </Text>
        </View>
      </View>

      <Card raised style={{ margin: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 14 }}>Your details</Text>
        <Field label="Full name (as on ID)" value={name} onChange={setName} placeholder="Rohit Kumar" />
        <Field label="Mobile number" value={profile.phone} onChange={() => {}} editable={false} />
        <Field label="Years of experience" value={exp} onChange={(t) => setExp(t.replace(/[^0-9]/g, '').slice(0, 2))} placeholder="6" keyboardType="number-pad" last />
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 6 }}>What work do you do?</Text>
        <Text variant="caption" color={C.faint} style={{ marginBottom: 12 }}>Pick one or more. You only get jobs you are approved for.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {categories.map((c) => {
            const on = trades.includes(c.slug);
            return (
              <Pressable key={c.slug} onPress={() => toggleTrade(c.slug)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1.5, borderColor: on ? C.brand : C.borderStrong, backgroundColor: on ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Icon name={c.icon} size={15} color={on ? C.brand : C.muted} strokeWidth={1.7} />
                <Text variant="small" color={on ? C.brandDark : C.ink2} style={{ fontFamily: 'Inter_500Medium' }}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 14 }}>Work area & identity</Text>
        <Field label="Primary work pincode" value={pincode} onChange={(t) => setPincode(t.replace(/[^0-9]/g, '').slice(0, 6))} placeholder="201309" keyboardType="number-pad" />
        <Field label="Last 4 digits of your Aadhaar" value={aadhaar} onChange={(t) => setAadhaar(t.replace(/\D/g, '').slice(0, 4))} placeholder="9012" keyboardType="number-pad" last />
        <Text variant="caption" color={C.faint} style={{ marginTop: 11 }}>
          We'll call you to check your ID and photo. Never send your full Aadhaar number or an OTP to anyone.
        </Text>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 8 }}>
        <Checkbox
          checked={policeConsent}
          onToggle={() => setPoliceConsent((v) => !v)}
          label="I agree to a police and background verification before my first job."
        />
        <View style={{ height: 14 }} />
        <Checkbox
          checked={privacy}
          onToggle={() => setPrivacy((v) => !v)}
          label="I accept Fixora's Privacy Policy, Terms of Service and Partner Code of Conduct."
          strong
        />
      </Card>

      <Text variant="caption" color={C.faint} style={{ paddingHorizontal: space.xxl, textAlign: 'center' }}>
        You'll see jobs in this app once you're approved.
      </Text>
    </Screen>
  );
}

function Checkbox({ checked, onToggle, label, strong }: { checked: boolean; onToggle: () => void; label: string; strong?: boolean }) {
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: checked ? C.brand : '#C3CAC3', backgroundColor: checked ? C.brand : C.surface, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        {checked && <Icon name="check" size={13} color={C.surface} strokeWidth={3} />}
      </View>
      <Text variant="small" color={strong ? C.ink : C.ink2} style={{ flex: 1, fontFamily: strong ? 'Inter_500Medium' : 'Inter_400Regular' }}>{label}</Text>
    </Pressable>
  );
}
