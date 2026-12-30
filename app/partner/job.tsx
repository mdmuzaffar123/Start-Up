import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Card, Row, Button } from '@/components/ui';
import { Icon } from '@/components/Icon';

const scope = [
  '2 bedrooms, living room and 1 balcony — floors, skirting, fans',
  '2 bathrooms — hard-water descaling and tile scrub',
  'Kitchen slab, cabinet fronts and sink degrease',
  'Before and after photos of every room',
];
const kit = ['Wet vacuum', 'Scrubber machine', 'Descaler kit', 'Microfibre set', 'Shoe covers'];

export default function PartnerJob() {
  return (
    <Screen
      edges={['top']}
      bg={C.dark}
      footer={
        <Row style={{ gap: 10 }}>
          <Button title="Decline" kind="secondary" style={{ width: 118 }} onPress={() => router.back()} />
          <Button title="Accept job · ₹620" kind="accent" style={{ flex: 1, minHeight: 52 }} onPress={() => router.replace('/partner/active')} />
        </Row>
      }
    >
      <View style={{ paddingHorizontal: space.screen, paddingTop: 6, paddingBottom: 18, alignItems: 'center' }}>
        <Text variant="overline" color={C.accent} style={{ marginBottom: 8 }}>New job request</Text>
        <Text variant="h1" color={C.surface} center style={{ marginBottom: 14 }}>Respond in 18 seconds</Text>
        <View style={{ width: '100%', height: 6, borderRadius: radius.pill, backgroundColor: C.dark3, overflow: 'hidden' }}>
          <View style={{ height: '100%', width: '62%', backgroundColor: C.accent, borderRadius: radius.pill }} />
        </View>
      </View>

      <View style={{ backgroundColor: C.ground, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: space.lg, paddingTop: 20 }}>
        <Card raised style={{ marginBottom: 12, alignItems: 'center' }}>
          <Text variant="small" color={C.muted}>You earn</Text>
          <Text variant="priceLg" style={{ marginTop: 3 }}>₹620</Text>
          <Text variant="smallStrong" color={C.success} style={{ marginTop: 4 }}>incl. ₹60 distance pay · paid out Monday</Text>
          <Row style={{ gap: 10, marginTop: 16 }}>
            {[{ v: '3.1 km', l: '14 min ride' }, { v: '5 hrs', l: '11:00 – 16:00' }, { v: '2 pros', l: 'with Imran S.' }].map((s) => (
              <View key={s.l} style={{ flex: 1, backgroundColor: C.ground, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
                <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16 }}>{s.v}</Text>
                <Text variant="caption" center color={C.muted} style={{ marginTop: 2 }}>{s.l}</Text>
              </View>
            ))}
          </Row>
        </Card>

        <Card raised style={{ marginBottom: 12 }}>
          <Text variant="h3" style={{ marginBottom: 12 }}>Deep cleaning — 2 BHK</Text>
          {scope.map((s) => (
            <Row key={s} style={{ alignItems: 'flex-start', gap: 10, marginBottom: 11 }}>
              <Icon name="check" size={16} color={C.brand} filled />
              <Text variant="small" color={C.ink2} style={{ flex: 1 }}>{s}</Text>
            </Row>
          ))}
          <Row style={{ gap: 11, alignItems: 'flex-start', marginTop: 4, paddingTop: 14, borderTopWidth: 1, borderColor: C.hairline }}>
            <Icon name="pin" size={17} color={C.muted} />
            <View style={{ flex: 1 }}>
              <Text variant="smallStrong">Skyline Residency, Block B, Sector 62</Text>
              <Text variant="caption" color={C.muted} style={{ marginTop: 2 }}>Full address and phone unlock when you accept</Text>
            </View>
          </Row>
        </Card>

        <Card raised style={{ marginBottom: 12 }}>
          <Text variant="overline" color={C.muted} style={{ marginBottom: 11 }}>Bring with you</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {kit.map((k) => (
              <View key={k} style={{ borderWidth: 1, borderColor: C.borderStrong, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 8 }}>
                <Text variant="small" color={C.ink2}>{k}</Text>
              </View>
            ))}
          </View>
          <Row style={{ gap: 10, alignItems: 'flex-start', marginTop: 14, backgroundColor: C.warnSoft, borderRadius: radius.md, padding: 12 }}>
            <Icon name="info" size={16} color="#7A5F22" />
            <Text variant="small" color={C.warnInk} style={{ flex: 1 }}>Customer note: "Two cats at home, please keep the main door shut. Start with the kitchen."</Text>
          </Row>
        </Card>

        <Card raised style={{ marginBottom: 18 }}>
          <Text variant="small" color={C.muted}>
            Declining is free, but 3 declines in a row pause new requests for 30 minutes. Cancelling after accepting affects your acceptance score.
          </Text>
        </Card>
      </View>
    </Screen>
  );
}
