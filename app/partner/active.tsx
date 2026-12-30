import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Button, Avatar } from '@/components/ui';
import { Icon } from '@/components/Icon';

const TASKS = ['Living room + balcony', 'Bedroom 1', 'Bedroom 2', 'Bathroom 1 descaling', 'Bathroom 2 descaling', 'Kitchen slab + cabinets'];

export default function PartnerActive() {
  const [done, setDone] = useState([true, true, true, true, false, false]);
  const count = done.filter(Boolean).length;
  const pct = Math.round((count / TASKS.length) * 100);

  return (
    <Screen
      edges={['top']}
      header={
        <View style={{ backgroundColor: C.dark, paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 18 }}>
          <Row style={{ gap: 10, marginBottom: 15 }}>
            <Pressable accessibilityLabel="Go back" onPress={() => router.replace('/partner')} hitSlop={10} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
              <Icon name="back" size={19} color={C.surface} />
            </Pressable>
            <Text variant="h3" color={C.surface} style={{ flex: 1 }}>In progress · 2h 14m</Text>
            <View style={{ backgroundColor: C.accent, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 5 }}>
              <Text variant="caption" color={C.surface} style={{ fontFamily: 'Inter_700Bold' }}>₹620</Text>
            </View>
          </Row>
          <Row style={{ gap: 12 }}>
            <Avatar initials="AR" size={42} bg={C.dark2} fg={C.surface} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" color={C.surface}>Aarav Raina</Text>
              <Text variant="caption" color={C.onDarkFaint} style={{ marginTop: 2 }}>B-404, Skyline Residency, Block B, Sector 62</Text>
            </View>
            <Pressable accessibilityLabel="Call customer" onPress={() => router.push('/support')} style={{ width: 38, height: 38, borderRadius: radius.pill, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="phone" size={17} color={C.surface} />
            </Pressable>
          </Row>
        </View>
      }
      footer={
        <Row style={{ gap: 10 }}>
          <Pressable accessibilityLabel="Raise an issue" onPress={() => router.push('/support')} style={{ width: 52, height: 52, borderRadius: radius.pill, borderWidth: 1.5, borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="info" size={19} />
          </Pressable>
          <Button title="Collect ₹3,805 & close" style={{ flex: 1, minHeight: 52 }} onPress={() => router.replace('/partner/earnings')} />
        </Row>
      }
    >
      <Card raised style={{ margin: space.lg, marginBottom: 12 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 13 }}>
          <Text variant="h3">Work checklist</Text>
          <Text variant="smallStrong" color={C.brandDark}>{count} of {TASKS.length}</Text>
        </Row>
        <View style={{ height: 7, borderRadius: radius.pill, backgroundColor: '#EDEFEA', overflow: 'hidden', marginBottom: 14 }}>
          <View style={{ height: '100%', width: `${pct}%`, backgroundColor: C.brand, borderRadius: radius.pill }} />
        </View>
        {TASKS.map((t, i) => (
          <Pressable key={t} onPress={() => setDone((d) => d.map((v, idx) => (idx === i ? !v : v)))} style={{ flexDirection: 'row', gap: 11, alignItems: 'center', paddingVertical: 9 }}>
            <View style={{ width: 21, height: 21, borderRadius: radius.sm, borderWidth: 2, borderColor: done[i] ? C.brand : '#C3CAC3', backgroundColor: done[i] ? C.brand : C.surface, alignItems: 'center', justifyContent: 'center' }}>
              {done[i] && <Icon name="check" size={12} color={C.surface} strokeWidth={3} />}
            </View>
            <Text variant="small" style={{ flex: 1, color: done[i] ? C.muted : C.ink, textDecorationLine: done[i] ? 'line-through' : 'none' }}>{t}</Text>
          </Pressable>
        ))}
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>Upload proof photos</Text>
        <Row style={{ gap: 9 }}>
          {[1, 2, 3, 4].map((n) => (
            <View key={n} style={{ flex: 1, aspectRatio: 1, borderRadius: radius.md, backgroundColor: C.sunken, borderWidth: 1, borderColor: '#CFD4CC', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="plus" size={20} color={C.hint} />
            </View>
          ))}
        </Row>
        <Text variant="small" color={C.muted} style={{ marginTop: 11 }}>4 of 8 uploaded · minimum 6 photos needed before you can close the job.</Text>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg, marginBottom: 12 }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>Extra work & spares</Text>
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: radius.md, padding: 13, marginBottom: 11 }}>
          <Row style={{ gap: 10, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">Chimney filter mesh</Text>
              <Text variant="caption" color={C.accentInk} style={{ marginTop: 2 }}>Sent to customer · awaiting approval</Text>
            </View>
            <Text variant="price" style={{ fontSize: 14 }}>₹349</Text>
          </Row>
        </View>
        <Button title="+ Add a spare or extra service" kind="secondary" full style={{ minHeight: 44, borderStyle: 'dashed', borderColor: '#C9CFC9' }} />
        <Text variant="small" color={C.muted} style={{ marginTop: 11 }}>
          Never take cash for extras outside the app — it is added to the customer's bill and paid out with your weekly settlement.
        </Text>
      </Card>

      <Card raised style={{ marginHorizontal: space.lg }}>
        <Text variant="h3" style={{ marginBottom: 12 }}>Payment</Text>
        <Row style={{ justifyContent: 'space-between', marginBottom: 9 }}><Text variant="small" color={C.ink2}>Customer pays</Text><Text variant="small" color={C.ink2}>₹3,805</Text></Row>
        <Row style={{ justifyContent: 'space-between', marginBottom: 9 }}><Text variant="small" color={C.ink2}>Mode</Text><Text variant="small" color={C.ink2}>Pay after service</Text></Row>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 1, borderColor: C.border, borderStyle: 'dashed', paddingTop: 11 }}>
          <Text variant="bodyStrong">Your payout</Text>
          <Text variant="price">₹620</Text>
        </Row>
      </Card>
    </Screen>
  );
}
