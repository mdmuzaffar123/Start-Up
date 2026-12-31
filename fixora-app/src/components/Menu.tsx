import React from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { color as C, space } from '@/theme/tokens';
import { Button, Card, Text } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';

export type MenuItem = { label: string; icon: IconName; meta?: string; go: Href | (() => void) };

/** A list of places to go. */
export function Menu({ items }: { items: MenuItem[] }) {
  return (
    <Card pad={0} style={{ marginHorizontal: space.screen, overflow: 'hidden' }}>
      {items.map((m, i) => (
        <Pressable
          key={m.label}
          accessibilityRole="button"
          onPress={() => (typeof m.go === 'function' ? m.go() : router.push(m.go))}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 54, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderColor: C.hairline }}
        >
          <Icon name={m.icon} size={20} color={C.brandDark} strokeWidth={1.7} />
          <Text variant="body" style={{ flex: 1, fontSize: 15 }}>{m.label}</Text>
          {!!m.meta && <Text variant="small" color={C.muted}>{m.meta}</Text>}
          <Icon name="chevron" size={16} color={C.hint} />
        </Pressable>
      ))}
    </Card>
  );
}

/** For pages that need an account. */
export function LoginFirst({ why }: { why: string }) {
  return (
    <View style={{ padding: space.xxl, paddingTop: 60, gap: 16, alignItems: 'center' }}>
      <Text variant="body" center color={C.muted}>{why}</Text>
      <Button title="Log in" onPress={() => router.push('/login')} />
    </View>
  );
}
