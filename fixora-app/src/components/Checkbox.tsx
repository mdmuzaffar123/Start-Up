import React from 'react';
import { Pressable, View } from 'react-native';
import { color as C } from '@/theme/tokens';
import { Text } from '@/components/ui';
import { Icon } from '@/components/Icon';

/** `children` is the label. Links inside it open without ticking the box. */
export function Checkbox({ checked, onToggle, label, children }: { checked: boolean; onToggle: () => void; label: string; children: React.ReactNode }) {
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: checked ? C.brand : '#C3CAC3', backgroundColor: checked ? C.brand : C.surface, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        {checked && <Icon name="check" size={13} color={C.surface} strokeWidth={3} />}
      </View>
      <Text variant="small" color={C.ink2} style={{ flex: 1 }}>{children}</Text>
    </Pressable>
  );
}
