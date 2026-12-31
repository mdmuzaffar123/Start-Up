import React from 'react';
import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color as C, radius } from '@/theme/tokens';
import { Text } from '@/components/ui';
import { Icon } from '@/components/Icon';

const MARKS = {
  google: { label: 'Continue with Google', mark: <GoogleMark /> },
  apple: { label: 'Continue with Apple', mark: <AppleMark /> },
  email: { label: 'Continue with email', mark: <Icon name="mail" size={20} color={C.ink} /> },
  phone: { label: 'Continue with mobile number', mark: <Icon name="phone" size={19} color={C.ink} /> },
};

export function SocialButton({ kind, disabled, onPress }: { kind: keyof typeof MARKS; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 52,
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: C.borderStrong,
        backgroundColor: pressed ? C.sunken : C.surface,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        opacity: disabled ? 0.6 : 1,
      })}
    >
      {MARKS[kind].mark}
      <Text variant="bodyStrong" style={{ fontSize: 15 }}>{MARKS[kind].label}</Text>
    </Pressable>
  );
}

function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
      <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <Path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z" />
    </Svg>
  );
}

function AppleMark() {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24">
      <Path fill="#000" d="M17.05 12.04c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.63-1.71-3.2-1.73-1.36-.14-2.66.8-3.35.8-.69 0-1.76-.78-2.9-.76-1.49.02-2.87.87-3.64 2.2-1.55 2.69-.4 6.67 1.11 8.85.74 1.07 1.62 2.27 2.77 2.23 1.11-.04 1.53-.72 2.87-.72 1.34 0 1.72.72 2.9.7 1.2-.02 1.96-1.09 2.69-2.17.85-1.24 1.2-2.44 1.22-2.5-.03-.01-2.34-.9-2.36-3.56zM14.88 5.6c.61-.74 1.02-1.77.91-2.8-.88.04-1.95.59-2.58 1.33-.57.65-1.07 1.7-.94 2.7.98.08 1.99-.5 2.61-1.23z" />
    </Svg>
  );
}
