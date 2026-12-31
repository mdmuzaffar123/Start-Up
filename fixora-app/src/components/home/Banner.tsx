import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { color as C, font } from '@/theme/tokens';
import { Text } from '@/components/ui';
import type { Occasion } from '@/data/home';
import { useLoop } from '@/lib/useLoop';
import { Skyline } from './Skyline';

const GOLD = '#FFC48A';
const HEIGHT = 218;

/** The season's greeting: letters drop in one by one over a lit-up neighbourhood. */
export function Banner({ occasion, width, playing }: { occasion: Occasion; width: number; playing: boolean }) {
  const { lines, note, scene } = occasion;
  return (
    <View accessible accessibilityLabel={`${lines.join(' ')}. ${note}`} style={{ height: HEIGHT, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}><Skyline width={width} /></View>
      {scene === 'fireworks' && (
        <>
          <Burst x={width * 0.14} y={56} size={44} tint={C.accent} on={playing} delay={300} />
          <Burst x={width * 0.86} y={42} size={52} tint={GOLD} on={playing} delay={1000} />
          <Burst x={width * 0.8} y={126} size={32} tint={C.brandMint} on={playing} delay={1700} />
          <Burst x={width * 0.1} y={132} size={30} tint={GOLD} on={playing} delay={2200} />
        </>
      )}
      {scene === 'lamps' && <Lamps width={width} on={playing} />}
      {scene === 'sun' && <Sun x={width * 0.84} on={playing} />}
      {scene === 'rain' && <Rain width={width} on={playing} />}
      <View style={{ alignItems: 'center', paddingTop: 18 }}>
        <Letters text={lines[0]} size={lines[0].length > 5 ? 38 : 46} from={200} />
        <Letters text={lines[1]} size={lines[1].length > 5 ? 38 : 46} from={200 + lines[0].length * 80} />
        <Rise delay={400 + (lines[0].length + lines[1].length) * 80}>
          <View style={{ backgroundColor: C.accent, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 4, marginTop: 6 }}>
            <Text style={{ fontFamily: font.display, fontSize: 13, letterSpacing: 2, color: C.dark }}>{note}</Text>
          </View>
        </Rise>
      </View>
    </View>
  );
}

function Letters({ text, size, from }: { text: string; size: number; from: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[...text].map((l, i) => <Letter key={i} letter={l} size={size} delay={from + i * 80} />)}
    </View>
  );
}

function Letter({ letter, size, delay }: { letter: string; size: number; delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const drop = Animated.spring(v, { toValue: 1, delay, friction: 5, tension: 70, useNativeDriver: true });
    drop.start();
    return () => drop.stop();
  }, [v, delay]);
  return (
    <Animated.Text
      style={{
        fontFamily: font.display, fontSize: size, lineHeight: size * 1.12, letterSpacing: 1.5, color: '#FFF1DF',
        opacity: v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '0deg'] }) },
        ],
      }}
    >
      {letter}
    </Animated.Text>
  );
}

function Rise({ delay, children }: { delay: number; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, delay, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>;
}

const RAYS = 12;

function Burst({ x, y, size, tint, on, delay }: { x: number; y: number; size: number; tint: string; on: boolean; delay: number }) {
  const v = useLoop(on, 2600, { delay });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>
      {Array.from({ length: RAYS }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', width: 3, height: 9, marginLeft: -1.5, marginTop: -4.5, borderRadius: 2, backgroundColor: tint,
            opacity: v.interpolate({ inputRange: [0, 0.05, 0.4, 0.7, 1], outputRange: [0, 1, 1, 0, 0] }),
            transform: [
              { rotate: `${(360 / RAYS) * i}deg` },
              { translateY: v.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, -size * (i % 2 ? 1 : 0.7), -size] }) },
              { scale: v.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0.4, 1, 0.3, 0.3] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

function Lamps({ width, on }: { width: number; on: boolean }) {
  const v = useLoop(on, 1800);
  const count = 11;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
      {Array.from({ length: count }, (_, i) => {
        const t = i / (count - 1);
        const lit = i % 2 ? [0.4, 1, 0.4] : [1, 0.4, 1];
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', left: t * (width - 10), top: 4 + Math.sin(t * Math.PI * 2) ** 2 * 18, width: 10, height: 14, borderRadius: 6, backgroundColor: i % 3 ? GOLD : C.accent,
              opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: lit }),
            }}
          />
        );
      })}
    </View>
  );
}

function Sun({ x, on }: { x: number; on: boolean }) {
  const v = useLoop(on, 4000);
  const ring = { position: 'absolute' as const, width: 64, height: 64, borderRadius: 32, backgroundColor: GOLD };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 32, top: 30 }}>
      <Animated.View style={[ring, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }] }]} />
      <View style={ring} />
    </View>
  );
}

function Rain({ width, on }: { width: number; on: boolean }) {
  const v = useLoop(on, 1100);
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: -HEIGHT, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, HEIGHT] }) }] }}>
      {/* Two copies, one above the other, so the loop has no seam. */}
      {Array.from({ length: 36 }, (_, i) => (
        <View key={i} style={{ position: 'absolute', left: ((i % 18) * 61) % width, top: (((i % 18) * 47) % HEIGHT) + (i < 18 ? 0 : HEIGHT), width: 1.5, height: 14, backgroundColor: C.brandMint, opacity: 0.45 }} />
      ))}
    </Animated.View>
  );
}
