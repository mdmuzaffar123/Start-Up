import React from 'react';
import { View, ScrollView, Pressable, StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { color as C, space, type as T, TOUCH } from '@/theme/tokens';
import { Text, Row } from './ui';
import { Icon } from './Icon';

/** Back one screen, or home if this screen was opened directly. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

/** Fixed header with optional back button and right slot. */
export function Header({
  title,
  step,
  right,
  onBack,
  dark,
}: {
  title?: string;
  step?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  dark?: boolean;
}) {
  const fg = dark ? C.surface : C.ink;
  return (
    <Row
      style={{
        paddingHorizontal: space.screen,
        paddingTop: 10,
        paddingBottom: 14,
        gap: 8,
        backgroundColor: dark ? C.dark : C.surface,
        borderBottomWidth: dark ? 0 : 1,
        borderColor: C.hairline,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={10}
        onPress={() => (onBack ? onBack() : goBack())}
        style={{ width: TOUCH, height: TOUCH, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="back" color={fg} />
      </Pressable>
      {!!title && (
        <Text variant="h2" color={fg} style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </Text>
      )}
      {!title && <View style={{ flex: 1 }} />}
      {!!step && <Text variant="smallStrong" color={C.muted}>{step}</Text>}
      {right}
    </Row>
  );
}

/** Screen scaffold: safe-area wrapped, optional scroll, optional sticky footer. */
export function Screen({
  children,
  header,
  footer,
  scroll = true,
  bg = C.ground,
  contentStyle,
  edges = ['top'],
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  bg?: string;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: ('top' | 'bottom')[];
}) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style="dark" />
      {header}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingBottom: 24 }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer && (
        <View
          style={{
            backgroundColor: C.surface,
            borderTopWidth: 1,
            borderColor: C.border,
            paddingHorizontal: space.lg,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 14),
          }}
        >
          {footer}
        </View>
      )}
    </SafeAreaView>
  );
}

/** Section eyebrow label. */
export function Overline({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Text variant="overline" color={C.muted} style={[{ paddingHorizontal: space.screen, marginBottom: 9 }, style as any]}>
      {children}
    </Text>
  );
}
