import React, { useCallback, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen, Header } from '@/components/Screen';
import { Text, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { isLoggedIn, useAuth } from '@/store/auth';
import { useAccount } from '@/store/account';
import { messagesApi, type Notification } from '@/store/messages';
import { formatMoment } from '@/lib/slots';

export default function Notifications() {
  useAuth((s) => s.token); // re-render on login and logout
  const loggedIn = isLoggedIn();
  const [notes, setNotes] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!loggedIn) return;
      messagesApi.notifications().then(
        async (list) => {
          setNotes(list);
          setError(null);
          if (list.some((n) => !n.read)) {
            await messagesApi.markRead().catch(() => {});
            useAccount.getState().refresh();
          }
        },
        (e) => setError(e.message)
      );
    }, [loggedIn])
  );

  return (
    <Screen edges={['top']} header={<Header title="Notifications" />}>
      {!loggedIn ? (
        <Empty text="Log in to see updates about your bookings.">
          <Button title="Log in" onPress={() => router.push('/login')} />
        </Empty>
      ) : error ? (
        <Empty text={error} />
      ) : !notes ? (
        <Empty text="Loading…" />
      ) : notes.length === 0 ? (
        <Empty text="Updates about your bookings and payments will show up here." />
      ) : (
        <View style={{ backgroundColor: C.surface }}>
          {notes.map((n) => <NoteRow key={n.id} n={n} />)}
        </View>
      )}
    </Screen>
  );
}

function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 16, paddingVertical: 60, paddingHorizontal: 28 }}>
      <Icon name="bell" size={44} color={C.hint} />
      <Text variant="body" center color={C.muted}>{text}</Text>
      {children}
    </View>
  );
}

function NoteRow({ n }: { n: Notification }) {
  return (
    <Pressable disabled={!n.link} onPress={() => router.push(n.link as any)} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: space.screen, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.hairline, backgroundColor: n.read ? C.surface : C.brandTint }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.md, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="bell" size={17} color={C.brand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{n.title}</Text>
        <Text variant="small" color={C.muted} style={{ marginTop: 3 }}>{n.body}</Text>
        <Text variant="caption" color={C.hint} style={{ marginTop: 5 }}>{formatMoment(n.createdAt)}</Text>
      </View>
      {!n.read && <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: C.accent, marginTop: 5 }} />}
    </Pressable>
  );
}
