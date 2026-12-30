import React, { useState } from 'react';
import { View, TextInput, Pressable, KeyboardTypeOptions } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useCatalog } from '@/store/catalog';

/**
 * Worker (professional) onboarding. Collects the details Fixora needs to verify
 * an honest worker before they can take jobs: identity, trade, experience,
 * work area, and documents. In production this posts to the admin verification
 * queue; here it validates locally and routes to the partner dashboard.
 */
export default function Register() {
  const categories = useCatalog((s) => s.categories);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [exp, setExp] = useState('');
  const [pincode, setPincode] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [pan, setPan] = useState('');
  const [trades, setTrades] = useState<string[]>([]);
  const [photo, setPhoto] = useState(false);
  const [idDoc, setIdDoc] = useState(false);
  const [policeConsent, setPoliceConsent] = useState(false);
  const [privacy, setPrivacy] = useState(false);

  const toggleTrade = (slug: string) =>
    setTrades((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug]));

  const detailsOk =
    name.trim().length > 2 &&
    phone.replace(/\D/g, '').length === 10 &&
    trades.length > 0 &&
    aadhaar.replace(/\D/g, '').length === 12;

  // The privacy checkbox is the explicit gate on the CTA.
  const canSubmit = detailsOk && privacy;

  return (
    <Screen
      edges={['top']}
      header={<Header title="Join as a professional" step="Verification" />}
      footer={
        <View>
          <Button
            title="Accept Privacy & Policy and register"
            full
            disabled={!canSubmit}
            onPress={() => router.replace('/partner')}
          />
          <Pressable onPress={() => router.replace('/login')} style={{ marginTop: 12, alignItems: 'center' }}>
            <Text variant="small" color={C.muted}>
              Already registered? <Text variant="smallStrong" color={C.brandDark}>Log in with mobile or email</Text>
            </Text>
          </Pressable>
        </View>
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
        <Field label="Mobile number" value={phone} onChange={(t) => setPhone(t.replace(/[^0-9]/g, '').slice(0, 10))} placeholder="98765 43210" keyboardType="number-pad" prefix="+91" />
        <Field label="Email (optional)" value={email} onChange={setEmail} placeholder="rohit@email.com" keyboardType="email-address" />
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
        <Field label="Aadhaar number" value={aadhaar} onChange={(t) => setAadhaar(t.replace(/[^0-9]/g, '').slice(0, 12))} placeholder="1234 5678 9012" keyboardType="number-pad" />
        <Field label="PAN (for payouts)" value={pan} onChange={(t) => setPan(t.toUpperCase().slice(0, 10))} placeholder="ABCDE1234F" last />
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="overline" color={C.muted} style={{ marginBottom: 12 }}>Upload documents</Text>
        <Row style={{ gap: 10 }}>
          <Upload label="Profile photo" done={photo} onPress={() => setPhoto((v) => !v)} icon="camera" />
          <Upload label="Aadhaar / ID" done={idDoc} onPress={() => setIdDoc((v) => !v)} icon="shield" />
        </Row>
        <Text variant="caption" color={C.faint} style={{ marginTop: 11 }}>
          A clear face photo and a government ID. We never show your documents to customers.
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
        Verification usually takes 24–48 hours. You'll get a notification when you're approved to take jobs.
      </Text>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  prefix,
  last,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  prefix?: string;
  last?: boolean;
}) {
  return (
    <View style={{ marginBottom: last ? 0 : 16 }}>
      <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 7 }}>{label}</Text>
      <Row style={{ borderWidth: 1.5, borderColor: C.border, backgroundColor: C.surface, borderRadius: radius.md, height: 48, paddingHorizontal: 13, gap: 9 }}>
        {!!prefix && (
          <>
            <Text variant="bodyStrong">{prefix}</Text>
            <View style={{ width: 1, height: 20, backgroundColor: C.border }} />
          </>
        )}
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={C.faint}
          keyboardType={keyboardType}
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'words'}
          style={{ flex: 1, fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink }}
        />
      </Row>
    </View>
  );
}

function Upload({ label, done, onPress, icon }: { label: string; done: boolean; onPress: () => void; icon: 'camera' | 'shield' }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Upload ${label}`}
      style={{ flex: 1, aspectRatio: 1.35, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: done ? C.brand : '#CFD4CC', backgroundColor: done ? C.brandSoft : C.sunken, alignItems: 'center', justifyContent: 'center', gap: 7 }}
    >
      <Icon name={done ? 'check' : icon} size={22} color={done ? C.brand : C.hint} filled={done} />
      <Text variant="caption" color={done ? C.brandDark : C.muted} style={{ fontFamily: 'Inter_600SemiBold' }}>{done ? 'Uploaded' : label}</Text>
    </Pressable>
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
