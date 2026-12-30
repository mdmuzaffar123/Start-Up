import React from 'react';
import { View, Pressable } from 'react-native';
import { color as C, radius } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { SLOT_TIMES, bookableDates, dateParts, formatTime, isOpen, type Slot } from '@/lib/slots';

export function DatePicker({ slot, onChange }: { slot: Slot; onChange: (s: Slot) => void }) {
  return (
    <Row style={{ gap: 9 }}>
      {bookableDates().map((date) => {
        const on = slot.date === date;
        const p = dateParts(date);
        return (
          <Pressable key={date} accessibilityLabel={`${p.dow} ${p.day} ${p.mon}`} onPress={() => onChange({ ...slot, date })} style={{ flex: 1, borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: on ? C.brand : C.surface, borderRadius: radius.card, paddingVertical: 11, alignItems: 'center', gap: 3 }}>
            <Text variant="caption" color={on ? C.brandMint : C.faint} style={{ fontFamily: 'Inter_600SemiBold' }}>{p.dow}</Text>
            <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: on ? C.surface : C.ink }}>{p.day}</Text>
            <Text variant="caption" color={on ? C.brandMint : C.faint}>{p.mon}</Text>
          </Pressable>
        );
      })}
    </Row>
  );
}

export function TimePicker({ slot, onChange }: { slot: Slot; onChange: (s: Slot) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
      {SLOT_TIMES.map((time) => {
        const open = isOpen({ date: slot.date, time });
        const on = open && slot.time === time;
        return (
          <Pressable key={time} disabled={!open} onPress={() => onChange({ ...slot, time })} style={{ width: '31.5%', borderWidth: 1.5, borderColor: on ? C.brand : C.border, backgroundColor: !open ? '#EDEFEA' : on ? C.brand : C.surface, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center' }}>
            <Text variant="smallStrong" color={!open ? '#A9B0A9' : on ? C.surface : C.ink2}>{formatTime(time)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
