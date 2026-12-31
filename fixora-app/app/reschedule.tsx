import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { color as C, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Card, Button } from '@/components/ui';
import { DatePicker, TimePicker } from '@/components/SlotPicker';
import { bookingTitle, isChangeable, useBooking } from '@/store/booking';
import { firstOpenSlot, formatSlot, isOpen } from '@/lib/slots';

export default function Reschedule() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const booking = useBooking((s) => s.bookings?.find((b) => b.code === code));
  const [slot, setSlot] = useState(firstOpenSlot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking || !isChangeable(booking)) return <Redirect href="/(tabs)/bookings" />;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await useBooking.getState().reschedule(booking.code, slot);
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<Header title="Reschedule" />}
      footer={
        <Button title={busy ? 'Saving…' : isOpen(slot) ? `Move to ${formatSlot(slot)}` : 'Pick a time'} full disabled={busy || !isOpen(slot)} onPress={save} />
      }
      contentStyle={{ padding: space.lg, gap: 14 }}
    >
      <Card raised>
        <Text variant="bodyStrong">{bookingTitle(booking)}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>Currently {formatSlot(booking)}</Text>
        {!!booking.proName && (
          <Text variant="small" color={C.warnInk} style={{ marginTop: 8 }}>{booking.proName} accepted the current time, so we'll find a professional for the new one.</Text>
        )}
      </Card>
      {!!error && <Text variant="small" color={C.danger}>{error}</Text>}
      <View style={{ gap: 12 }}>
        <Text variant="h3">Pick a new date</Text>
        <DatePicker slot={slot} onChange={setSlot} />
      </View>
      <View style={{ gap: 12 }}>
        <Text variant="h3">Pick a start time</Text>
        <TimePicker slot={slot} onChange={setSlot} />
      </View>
    </Screen>
  );
}
