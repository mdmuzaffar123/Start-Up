import React, { useState } from 'react';
import { View, TextInput, Pressable, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useProfile } from '@/store/profile';

export default function ProfileEdit() {
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [address, setAddress] = useState(profile.address);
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

  const save = () => {
    profile.update({ name: name.trim(), phone, email: email.trim(), address, photoUri: photo });
    router.back();
  };

  const initials = (() => {
    const p = name.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || 'U';
  })();

  return (
    <Screen
      edges={['top']}
      header={<Header title="Edit profile" />}
      footer={<Button title="Save changes" full disabled={name.trim().length < 2} onPress={save} />}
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
        <Field label="Mobile number" value={phone} onChange={setPhone} placeholder="+91 ..." keyboardType="phone-pad" />
        <Field label="Email" value={email} onChange={setEmail} placeholder="you@email.com" keyboardType="email-address" />
        <Field label="Default address" value={address} onChange={setAddress} placeholder="Flat, society, area, pincode" multiline last />
      </Card>

      <Text variant="caption" color={C.faint} style={{ paddingHorizontal: space.xxl, textAlign: 'center', marginTop: 16 }}>
        Changing your number sends a new OTP to verify it. Your address is used to match nearby professionals.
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
  multiline,
  last,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  keyboardType?: any;
  multiline?: boolean;
  last?: boolean;
}) {
  return (
    <View style={{ marginBottom: last ? 0 : 16 }}>
      <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 7 }}>{label}</Text>
      <View style={{ borderWidth: 1.5, borderColor: C.border, backgroundColor: C.surface, borderRadius: radius.md, minHeight: 48, paddingHorizontal: 13, justifyContent: 'center' }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={C.faint}
          keyboardType={keyboardType}
          multiline={multiline}
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
          style={{ fontFamily: 'Inter_500Medium', fontSize: 15, color: C.ink, paddingVertical: multiline ? 12 : 0, textAlignVertical: multiline ? 'top' : 'center' }}
        />
      </View>
    </View>
  );
}
