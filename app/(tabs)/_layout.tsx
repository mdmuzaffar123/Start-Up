import React from 'react';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { color as C, font } from '@/theme/tokens';
import { Icon, IconName } from '@/components/Icon';
import { useT } from '@/store/i18n';

function tab(name: IconName, filled = false) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Icon name={name} color={typeof color === 'string' ? color : undefined} size={size} filled={filled && (color === C.brand)} />
  );
}

export default function TabsLayout() {
  const t = useT();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.brand,
        tabBarInactiveTintColor: C.faint,
        tabBarStyle: { borderTopColor: C.border, backgroundColor: C.surface, height: 62, paddingTop: 6, paddingBottom: 10 },
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 10.5 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tab_home'), tabBarIcon: tab('home') }} />
      <Tabs.Screen name="bookings" options={{ title: t('tab_bookings'), tabBarIcon: tab('calendar') }} />
      <Tabs.Screen name="assistant" options={{ title: t('tab_assistant'), tabBarIcon: tab('sparkle') }} />
      <Tabs.Screen name="account" options={{ title: t('tab_account'), tabBarIcon: tab('user') }} />
      {/* Plus stays routable from Home banner & Account, but not a tab button */}
      <Tabs.Screen name="plus" options={{ href: null }} />
    </Tabs>
  );
}
