import React from 'react';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color as C, font } from '@/theme/tokens';
import { Icon, type IconName } from '@/components/Icon';
import { TAB_BAR_HEIGHT } from '@/lib/tabBar';
import { isLoggedIn, useAuth } from '@/store/auth';
import { useP } from '@/store/i18n';
import { usePartner } from '@/store/partner';

const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) => <Icon name={name} size={size} color={color as string} />;

export default function PartnerTabs() {
  const p = useP();
  const { bottom } = useSafeAreaInsets();
  useAuth((s) => s.token); // re-render on login and logout
  const status = usePartner((s) => s.me?.status);
  // Someone who hasn't registered yet has nowhere else to go.
  const shown = isLoggedIn() && (status === 'approved' || status === 'pending');
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accentInk,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: shown
          ? { borderTopColor: C.border, backgroundColor: C.surface, height: TAB_BAR_HEIGHT + bottom, paddingTop: 4, paddingBottom: 4 + bottom }
          : { display: 'none' },
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11.5 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: p('Jobs'), tabBarIcon: icon('briefcase') }} />
      <Tabs.Screen name="earnings" options={{ title: p('Earnings'), tabBarIcon: icon('rupee') }} />
      <Tabs.Screen name="profile" options={{ title: p('Profile'), tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
