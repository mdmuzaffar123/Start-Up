import React, { useState } from 'react';
import { View, Pressable, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header, goBack } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import { Field } from '@/components/Field';
import { initialsOf, useProfile } from '@/store/profile';
import { addressText, useDefaultAddress } from '@/store/addresses';
import { isLoggedIn, useAuth } from '@/store/auth';
import { notify } from '@/lib/dialog';

export default function ProfileEdit() {
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [busy, setBusy] = useState(false);
  const address = useDefaultAddress();
  const loggedIn = isLoggedIn();
  const user = useAuth((s) => s.user);
  const emailOk = !email.trim() || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const [photo, setPhoto] = useState<string | null>(profile.photoUri);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to set a profile picture.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled) setPhoto(res.assets[0].uri);
  };

  const save = async () => {
    setBusy(true);
    try {
      await useAuth.getState().saveProfile({ name: name.trim(), email: email.trim() });
      profile.update({ photoUri: photo });
      goBack();
    } catch (e) {
      notify("Couldn't save your profile", (e as Error).message);
      setBusy(false);
    }
  };

  const initials = initialsOf(name);

  return (
    <Screen
      edges={['top']}
      header={<Header title="Edit profile" />}
      footer={
        loggedIn ? (
          <Button title={busy ? 'Saving…' : 'Save changes'} full disabled={busy || name.trim().length < 2 || !emailOk} onPress={save} />
        ) : (
          <Button title="Log in" full onPress={() => router.replace('/login')} />
        )
      }
    >
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        <Pressable onPress={pickPhoto} accessibilityLabel="Change profile photo">
          {photo ? (
            <Image source={{ uri: photo }} style={{ width: 96, height: 96, borderRadius: radius.pill }} />
          ) : (
            <View style={{ width: 96, height: 96, borderRadius: radius.pill, backgroundColor: C.brandDark, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 34, color: C.surface }}>{initials}</Text>
            </View>
          )}
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: radius.pill, backgroundColor: C.brand, borderWidth: 3, borderColor: C.ground, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="camera" size={16} color={C.surface} />
          </View>
        </Pressable>
        <Pressable onPress={pickPhoto}><Text variant="smallStrong" color={C.brandDark} style={{ marginTop: 12 }}>Change photo</Text></Pressable>
      </View>

      <Card raised style={{ marginHorizontal: space.lg }}>
        <Field label="Full name" value={name} onChange={setName} placeholder="Your name" />
        {profile.phone ? (
          <Field label="Mobile number" value={profile.phone} onChange={() => {}} editable={false} />
        ) : (
          loggedIn && <AddRow icon="phone" label="Mobile number" text="Add it to book visits" onPress={() => router.push({ pathname: '/login', params: { link: 'phone' } })} />
        )}
        <Field label="Email (for invoices, optional)" value={email} onChange={setEmail} placeholder="you@email.com" keyboardType="email-address" />
        {loggedIn && !user?.login_email && <AddRow icon="mail" label="Log in with email" text="Add an email, to log in with it too" onPress={() => router.push({ pathname: '/login', params: { link: 'email' } })} />}
        <AddRow icon="pin" label="Address" text={address ? addressText(address) : 'Add your address'} onPress={() => router.push('/location')} last />
      </Card>

      <Text variant="caption" color={C.faint} style={{ paddingHorizontal: space.xxl, textAlign: 'center', marginTop: 16 }}>
        You log in with {[profile.phone, user?.login_email].filter(Boolean).join(' or ') || 'your number or email'}. That can't be changed here.
      </Text>
    </Screen>
  );
}

function AddRow({ icon, label, text, onPress, last }: { icon: IconName; label: string; text: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: last ? 0 : 18 }}>
      <Icon name={icon} size={18} color={C.muted} />
      <View style={{ flex: 1 }}>
        <Text variant="smallStrong" color={C.muted}>{label}</Text>
        <Text variant="small" style={{ marginTop: 3 }}>{text}</Text>
      </View>
      <Icon name="chevron" size={16} color={C.hint} />
    </Pressable>
  );
}
