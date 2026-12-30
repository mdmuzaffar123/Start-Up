import React from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { color as C, radius, space } from '@/theme/tokens';
import { Screen } from '@/components/Screen';
import { Text, Button, Card, Row, Badge } from '@/components/ui';
import { Icon } from '@/components/Icon';

const saved = [
  { label: 'Office', line: 'WeWork Berger, Sector 16B, Noida' },
  { label: "Mom's place", line: 'C-12, Rajouri Garden, New Delhi' },
];

export default function Location() {
  return (
    <Screen
      scroll={false}
      edges={['top']}
      footer={<Button title="Confirm this address" full onPress={() => router.replace('/(tabs)')} />}
    >
      <View style={{ height: 300, backgroundColor: '#E4EAE4' }}>
        <Svg width="100%" height={300} viewBox="0 0 390 300" fill="none" preserveAspectRatio="xMidYMid slice">
          <Rect width={390} height={300} fill="#E4EAE4" />
          <Path d="M-10 86h410M-10 214h410M104 -10v320M282 -10v320" stroke={C.ground} strokeWidth={15} />
          <Path d="M-10 150h410M196 -10v320" stroke="#FFFFFF" strokeWidth={8} />
          <Rect x={120} y={20} width={146} height={52} rx={4} fill="#CFE0D2" />
          <Rect x={18} y={100} width={70} height={38} rx={4} fill="#D4DED6" />
          <Rect x={298} y={164} width={74} height={38} rx={4} fill="#CFE0D2" />
          <Circle cx={195} cy={150} r={52} fill={C.brand} opacity={0.1} />
          <Circle cx={195} cy={150} r={30} fill={C.brand} opacity={0.14} />
        </Svg>

        <View style={{ position: 'absolute', left: 178, top: 118, alignItems: 'center' }}>
          <View style={{ backgroundColor: C.ink, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, marginBottom: 5 }}>
            <Text variant="caption" color={C.surface} style={{ fontFamily: 'Inter_600SemiBold' }}>Your home</Text>
          </View>
          <Svg width={28} height={36} viewBox="0 0 30 38" fill="none">
            <Path d="M15 37s12-13.4 12-22A12 12 0 1 0 3 15c0 8.6 12 22 12 22Z" fill={C.accent} />
            <Circle cx={15} cy={15} r={5} fill={C.surface} />
          </Svg>
        </View>

        <Row style={{ position: 'absolute', top: 16, left: 20, right: 20, gap: 10 }}>
          <Pressable
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="back" size={18} />
          </Pressable>
          <Row style={{ flex: 1, height: 42, backgroundColor: C.surface, borderRadius: radius.md, paddingHorizontal: 12, gap: 8 }}>
            <Icon name="search" size={17} color={C.muted} />
            <Text variant="body" color="#7C857C">Search area, street or society</Text>
          </Row>
        </Row>

        <Pressable style={{ position: 'absolute', right: 20, bottom: 18, height: 40, borderRadius: radius.pill, backgroundColor: C.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Icon name="navigate" size={15} color={C.brand} />
          <Text variant="smallStrong" color={C.brand}>Use current</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, backgroundColor: C.ground, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18, paddingHorizontal: space.screen, paddingTop: 20 }}>
        <Text variant="h2" style={{ marginBottom: 4 }}>Where do you need service?</Text>
        <Text variant="small" color={C.muted}>Fixora is live in 14 pin codes near you</Text>

        <Card raised style={{ marginTop: 14, borderWidth: 1.5, borderColor: C.brand }}>
          <Row style={{ alignItems: 'flex-start', gap: 12 }}>
            <Icon name="pin" size={19} color={C.brand} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">Sector 62, Noida</Text>
              <Text variant="small" color={C.muted} style={{ marginTop: 2 }}>
                B-404, Skyline Residency, Block B, Noida, UP 201309
              </Text>
            </View>
            <Badge label="Home" />
          </Row>
        </Card>

        <View style={{ marginTop: 10 }}>
          {saved.map((s) => (
            <Pressable key={s.label} onPress={() => router.replace('/(tabs)')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderColor: '#E6E8E3' }}>
              <Icon name="home" size={18} color={C.muted} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{s.label}</Text>
                <Text variant="small" color={C.muted} numberOfLines={1}>{s.line}</Text>
              </View>
              <Icon name="chevron" size={16} color={C.hint} />
            </Pressable>
          ))}
        </View>
      </View>
    </Screen>
  );
}
