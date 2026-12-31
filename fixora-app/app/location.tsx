import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Button, Card, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Field } from '@/components/Field';
import { addressText, useAddresses, type Address } from '@/store/addresses';
import { isLoggedIn, useAuth } from '@/store/auth';
import { confirmAction, notify } from '@/lib/dialog';

const LABELS = ['Home', 'Office', 'Other'];

/** Choose where visits go, or add an address. Shown after login with `next=home`. */
export default function Location() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { list, error, refresh, choose, remove, add } = useAddresses();
  useAuth((s) => s.token); // re-render on login and logout
  const loggedIn = isLoggedIn();

  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState(LABELS[0]);
  const [line, setLine] = useState('');
  const [area, setArea] = useState('');
  const [pincode, setPincode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { refresh(); }, [refresh]);

  const showForm = loggedIn && (adding || list?.length === 0);
  const valid = line.trim().length >= 3 && area.trim().length >= 3 && /^[1-9]\d{5}$/.test(pincode);

  const done = () => {
    if (next !== 'home' && router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const save = async () => {
    setBusy(true);
    try {
      await add({ label, line: line.trim(), area: area.trim(), pincode });
      done();
    } catch (e) {
      notify("Couldn't save the address", (e as Error).message);
      setBusy(false);
    }
  };

  const pick = (a: Address) => {
    choose(a.id).then(done, (e) => notify("Couldn't use that address", e.message));
  };

  const askRemove = (a: Address) =>
    confirmAction('Remove this address?', addressText(a), 'Remove', () => {
      remove(a.id).catch((e) => notify("Couldn't remove it", e.message));
    });

  return (
    <Screen
      header={<Header title="Where do you need service?" onBack={done} />}
      contentStyle={{ padding: space.lg, gap: 12 }}
      footer={
        !loggedIn ? (
          <Button title="Log in" full onPress={() => router.push('/login')} />
        ) : showForm ? (
          <Button title={busy ? 'Saving…' : 'Save and use this address'} full disabled={!valid || busy} onPress={save} />
        ) : undefined
      }
    >
      {!loggedIn && <Text variant="body" color={C.muted}>Log in to save your address and book a visit.</Text>}
      {loggedIn && !!error && (
        <Row style={{ gap: 12, backgroundColor: C.warnSoft, borderRadius: radius.card, padding: 13 }}>
          <Text variant="small" color={C.warnInk} style={{ flex: 1 }}>{error}</Text>
          <Pressable onPress={refresh} hitSlop={8}><Text variant="smallStrong" color={C.warnInk}>Retry</Text></Pressable>
        </Row>
      )}

      {!adding && list?.map((a) => (
        <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Use ${a.label} address`} onPress={() => pick(a)}>
          <Card raised style={{ borderWidth: 1.5, borderColor: a.isDefault ? C.brand : 'transparent' }}>
            <Row style={{ alignItems: 'flex-start', gap: 12 }}>
              <Icon name={a.label === 'Home' ? 'home' : 'pin'} size={19} color={a.isDefault ? C.brand : C.muted} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{a.label}</Text>
                <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>{addressText(a)}</Text>
              </View>
              <Pressable accessibilityLabel={`Remove ${a.label} address`} onPress={() => askRemove(a)} hitSlop={10}>
                <Text variant="smallStrong" color={C.danger}>Remove</Text>
              </Pressable>
            </Row>
          </Card>
        </Pressable>
      ))}

      {!showForm && !!list?.length && (
        <Button title="Add a new address" kind="secondary" full left={<Icon name="plus" size={16} color={C.ink} />} onPress={() => setAdding(true)} />
      )}

      {showForm && (
        <Card raised>
          <Row style={{ gap: 8, marginBottom: 16 }}>
            {LABELS.map((l) => (
              <Pressable key={l} onPress={() => setLabel(l)} style={{ borderWidth: 1.5, borderColor: label === l ? C.brand : C.borderStrong, backgroundColor: label === l ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text variant="small" color={label === l ? C.brandDark : C.ink2}>{l}</Text>
              </Pressable>
            ))}
          </Row>
          <Field label="Flat, building and street" value={line} onChange={setLine} placeholder="B-404, Skyline Residency" maxLength={160} />
          <Field label="Area and city" value={area} onChange={setArea} placeholder="Sector 62, Noida" maxLength={100} />
          <Field label="Pincode" value={pincode} onChange={(t) => setPincode(t.replace(/\D/g, '').slice(0, 6))} placeholder="201309" keyboardType="number-pad" last />
          {adding && (
            <Pressable onPress={() => setAdding(false)} style={{ alignSelf: 'center', marginTop: 16 }}>
              <Text variant="smallStrong" color={C.muted}>Back to saved addresses</Text>
            </Pressable>
          )}
        </Card>
      )}
      {showForm && (
        <Text variant="caption" center color={C.faint}>
          Professionals see only your area until they accept your booking.
        </Text>
      )}
      {next === 'home' && (
        <Pressable onPress={done} style={{ alignSelf: 'center', padding: 8 }}>
          <Text variant="smallStrong" color={C.brandDark}>Skip for now</Text>
        </Pressable>
      )}
    </Screen>
  );
}
