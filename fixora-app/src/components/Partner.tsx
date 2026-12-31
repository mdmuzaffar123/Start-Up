import React from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Header, Screen } from '@/components/Screen';
import { Button, Text } from '@/components/ui';
import { isLoggedIn, useAuth } from '@/store/auth';
import { useLang, useP } from '@/store/i18n';
import { usePartner, usePartnerRefresh, type Partner } from '@/store/partner';

/** Back one screen, or to the jobs if this one was opened directly. */
export const backToPartner = () => (router.canGoBack() ? router.back() : router.replace('/partner'));

/** Shown until their details are here. Anyone who has none is sent to /partner. */
export function NotReady() {
  const p = useP();
  const { me, error, refresh } = usePartner();
  if (!isLoggedIn() || me !== undefined) return <Redirect href="/partner" />;
  return (
    <View style={{ flex: 1, backgroundColor: C.surface, padding: space.xxl, justifyContent: 'center', gap: 16, alignItems: 'center' }}>
      <Text variant="body" center color={C.muted}>{error ? p(error) : p('Loading…')}</Text>
      {!!error && <Button title={p('Try again')} onPress={refresh} />}
    </View>
  );
}

/** Their details, once they are here and they may use the app. */
export function useMe(): Partner | null {
  usePartnerRefresh();
  useAuth((s) => s.token); // re-render on logout
  const me = usePartner((s) => s.me);
  return isLoggedIn() && me && me.status !== 'rejected' ? me : null;
}

/** A page of the professional app. */
export function PartnerPage({ title, children }: { title: string; children: (me: Partner) => React.ReactNode }) {
  const me = useMe();
  if (!me) return <NotReady />;
  return (
    <Screen header={<Header title={title} onBack={backToPartner} />} contentStyle={{ padding: space.lg, gap: 14 }}>
      {children(me)}
    </Screen>
  );
}

/** One tap between Hindi and English. Every other language is on the language page. */
export function LangSwitch({ dark }: { dark?: boolean }) {
  const { code, setLang } = useLang();
  const hindi = code === 'hi';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hindi ? 'Change to English' : 'हिंदी में बदलें'}
      hitSlop={6}
      onPress={() => setLang(hindi ? 'en' : 'hi')}
      style={{ borderWidth: 1, borderColor: dark ? C.dark3 : C.border, borderRadius: radius.pill, paddingHorizontal: 13, minHeight: 36, justifyContent: 'center' }}
    >
      <Text style={{ fontFamily: font.semibold, fontSize: 13, color: dark ? C.surface : C.ink }}>{hindi ? 'English' : 'हिंदी'}</Text>
    </Pressable>
  );
}

/** A few choices, one picked. */
export function Choices<T extends string | number>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T | null; onChange: (id: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.id)} style={{ borderWidth: 1.5, borderColor: on ? C.brand : C.borderStrong, backgroundColor: on ? C.brandSoft : C.surface, borderRadius: radius.pill, paddingHorizontal: 15, minHeight: 42, justifyContent: 'center' }}>
            <Text variant="smallStrong" color={on ? C.brandDark : C.ink2}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
