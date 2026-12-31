import React from 'react';
import { Animated, Easing, Image, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { color as C, font, radius, space } from '@/theme/tokens';
import { Text, Row } from '@/components/ui';
import { servicePhoto } from '@/data/photos';
import type { Service } from '@/data/catalog';
import { inr } from '@/lib/money';
import { useLoop } from '@/lib/useLoop';

const FLOW = Easing.inOut(Easing.quad);

/** The big AC card, with cool air flowing out of the photo. */
export function AcCard({ service, width, playing }: { service: Service; width: number; playing: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/service/${service.id}`)} style={{ marginHorizontal: space.screen, borderRadius: radius.sheet, backgroundColor: '#DCEBF0', overflow: 'hidden' }}>
      <Image source={servicePhoto(service)} style={{ width: '100%', height: 210 }} resizeMode="cover" accessible={false} />
      <View pointerEvents="none" style={{ position: 'absolute', left: width * 0.16, right: width * 0.16, top: 118, height: 104, overflow: 'hidden' }}>
        {[0, 1, 2].map((i) => <Air key={i} delay={i * 900} on={playing} />)}
      </View>
      <View style={{ padding: 18 }}>
        <Text style={{ fontFamily: font.display, fontSize: 25, lineHeight: 29 }}>Cool air.{'\n'}Clean air.</Text>
        <Text variant="small" color={C.ink2} style={{ marginTop: 6 }}>{service.name}, with a 30-day service guarantee</Text>
        <Row style={{ marginTop: 14, justifyContent: 'space-between' }}>
          <View>
            <Text variant="caption" color={C.muted}>Per unit</Text>
            <Text variant="price">{inr(service.price)}</Text>
          </View>
          <View style={{ backgroundColor: C.dark, borderRadius: radius.md, paddingHorizontal: 20, paddingVertical: 12 }}>
            <Text variant="bodyStrong" color={C.surface}>Book now</Text>
          </View>
        </Row>
      </View>
    </Pressable>
  );
}

function Air({ delay, on }: { delay: number; on: boolean }) {
  const v = useLoop(on, 2700, { delay, easing: FLOW });
  return (
    <Animated.View
      style={{
        position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center',
        opacity: v.interpolate({ inputRange: [0, 0.25, 0.7, 1], outputRange: [0, 0.9, 0.6, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-10, 56] }) }],
      }}
    >
      <Svg width={210} height={40} viewBox="0 0 210 40" fill="none">
        <Path d="M10 6q8 14 0 28M48 6q8 14 0 28M86 6q8 14 0 28M124 6q8 14 0 28M162 6q8 14 0 28M200 6q8 14 0 28" stroke={C.surface} strokeWidth={4} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
