import React from 'react';
import {
  Text as RNText,
  TextProps,
  View,
  ViewProps,
  Pressable,
  PressableProps,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { color as C, radius, shadow, TOUCH, type as T } from '@/theme/tokens';

/* ---------- Text ---------- */

type Variant = keyof typeof T;
type TextKind = TextProps & { variant?: Variant; color?: string; center?: boolean };

export function Text({ variant = 'body', color, center, style, ...rest }: TextKind) {
  return (
    <RNText
      style={[
        T[variant],
        { color: color ?? C.ink },
        center && { textAlign: 'center' },
        style,
      ]}
      {...rest}
    />
  );
}

/* ---------- Card ---------- */

type CardProps = ViewProps & { pad?: number; raised?: boolean };

export function Card({ pad = 16, raised, style, ...rest }: CardProps) {
  return (
    <View
      style={[
        { backgroundColor: C.surface, borderRadius: radius.card, padding: pad },
        raised && shadow.card,
        style,
      ]}
      {...rest}
    />
  );
}

/* ---------- Button ---------- */

export type ButtonProps = PressableProps & {
  title: string;
  kind?: 'primary' | 'accent' | 'secondary' | 'dark';
  disabled?: boolean;
  full?: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  title,
  kind = 'primary',
  disabled,
  full,
  left,
  right,
  style,
  ...rest
}: ButtonProps) {
  const bg =
    disabled
      ? C.borderStrong
      : kind === 'primary'
      ? C.brand
      : kind === 'accent'
      ? C.accent
      : kind === 'dark'
      ? C.dark
      : C.surface;
  const fg =
    disabled ? C.faint : kind === 'secondary' ? C.ink : C.surface;
  const bordered = kind === 'secondary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: pressed && !disabled ? 0.9 : 1 },
        bordered && { borderWidth: 1.5, borderColor: C.borderStrong },
        full && { alignSelf: 'stretch' },
        style,
      ]}
      {...rest}
    >
      {left}
      <RNText style={[T.bodyStrong, { color: fg, fontSize: 15 }]}>{title}</RNText>
      {right}
    </Pressable>
  );
}

/* ---------- Pill / Badge ---------- */

export function Badge({
  label,
  bg = C.brandSoft,
  fg = C.brandDark,
}: {
  label: string;
  bg?: string;
  fg?: string;
}) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 }}>
      <RNText style={[T.caption, { color: fg, fontFamily: 'Inter_700Bold' }]}>{label}</RNText>
    </View>
  );
}

/* ---------- Avatar (initials) ---------- */

export function Avatar({
  initials,
  size = 44,
  bg = C.brandDark,
  fg = C.surface,
}: {
  initials: string;
  size?: number;
  bg?: string;
  fg?: string;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.pill,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <RNText style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: size * 0.34, color: fg }}>
        {initials}
      </RNText>
    </View>
  );
}

/* ---------- Divider & Row ---------- */

export function Divider({ dashed }: { dashed?: boolean }) {
  return (
    <View
      style={{
        borderBottomWidth: 1,
        borderColor: C.hairline,
        borderStyle: dashed ? 'dashed' : 'solid',
      }}
    />
  );
}

export function Row({ style, ...rest }: ViewProps) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 50,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 22,
  },
});
