import React from 'react';
import { View, TextInput, type TextInputProps } from 'react-native';
import { color as C, radius } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';

/** Labelled text input used by the app's forms. */
export function Field({
  label,
  value,
  onChange,
  prefix,
  last,
  ...input
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  prefix?: string;
  last?: boolean;
} & Omit<TextInputProps, 'value' | 'onChange' | 'onChangeText' | 'style'>) {
  return (
    <View style={{ marginBottom: last ? 0 : 16 }}>
      <Text variant="smallStrong" color={C.muted} style={{ marginBottom: 7 }}>{label}</Text>
      <Row style={{ borderWidth: 1.5, borderColor: C.border, backgroundColor: input.editable === false ? C.sunken : C.surface, borderRadius: radius.md, minHeight: 48, paddingHorizontal: 13, gap: 9 }}>
        {!!prefix && (
          <>
            <Text variant="bodyStrong">{prefix}</Text>
            <View style={{ width: 1, height: 20, backgroundColor: C.border }} />
          </>
        )}
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholderTextColor={C.faint}
          autoCapitalize={input.keyboardType === 'email-address' ? 'none' : 'words'}
          {...input}
          style={{ flex: 1, minWidth: 0, fontFamily: 'Inter_500Medium', fontSize: 15, color: input.editable === false ? C.muted : C.ink, paddingVertical: 12 }}
        />
      </Row>
    </View>
  );
}
