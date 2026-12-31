import React from 'react';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ColorValue } from 'react-native';
import { color as C, font } from '@/theme/tokens';
import { Icon, IconName } from '@/components/Icon';
import { tabBarAway, TAB_BAR_HEIGHT } from '@/lib/tabBar';
import { useT } from '@/store/i18n';

function tab(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Icon name={name} color={typeof color === 'string' ? color : undefined} size={size} />
  );
}

export default function TabsLayout() {
  const t = useT();
  const { bottom } = useSafeAreaInsets();
  const height = TAB_BAR_HEIGHT + bottom;
  const bar = { borderTopColor: C.border, backgroundColor: C.surface, height, paddingTop: 4, paddingBottom: 4 + bottom };
  // On Home the page runs underneath, so the bar can slide out of the way.
  const slidingBar = {
    ...bar,
    position: 'absolute' as const,
    transform: [{ translateY: tabBarAway.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }],
  };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.brand,
        tabBarInactiveTintColor: C.faint,
        tabBarStyle: bar,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 10.5 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tab_home'), tabBarIcon: tab('home'), tabBarStyle: slidingBar }} />
      <Tabs.Screen name="bookings" options={{ title: t('tab_bookings'), tabBarIcon: tab('calendar') }} />
      <Tabs.Screen name="assistant" options={{ title: t('tab_assistant'), tabBarIcon: tab('sparkle') }} />
      <Tabs.Screen name="account" options={{ title: t('tab_account'), tabBarIcon: tab('user') }} />
      {/* Plus stays routable from Home banner & Account, but not a tab button */}
      <Tabs.Screen name="plus" options={{ href: null }} />
    </Tabs>
  );
}
