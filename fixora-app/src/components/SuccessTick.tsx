import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { color as C, radius } from '@/theme/tokens';
import { Icon } from '@/components/Icon';

/** A tick that pops in, draws itself and sends out two rings. Plays once. */
export function SuccessTick({ size = 84, bg = C.success }: { size?: number; bg?: string }) {
  const pop = useRef(new Animated.Value(0)).current;
  const draw = useRef(new Animated.Value(0)).current;
  const rings = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.timing(draw, { toValue: 1, duration: 320, delay: 200, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.timing(rings, { toValue: 1, duration: 1100, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [pop, draw, rings]);

  const ring = (from: number, scale: number) => (
    <Animated.View
      style={{
        position: 'absolute', width: size, height: size, borderRadius: radius.pill, backgroundColor: bg,
        opacity: rings.interpolate({ inputRange: [0, from, 1], outputRange: [0, 0.3, 0] }),
        transform: [{ scale: rings.interpolate({ inputRange: [0, 1], outputRange: [0.8, scale] }) }],
      }}
    />
  );
  const icon = size * 0.52;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {ring(0.1, 1.55)}
      {ring(0.3, 2.1)}
      <Animated.View style={{ width: size, height: size, borderRadius: radius.pill, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
        <View style={{ width: icon, height: icon }}>
          <Animated.View style={{ height: icon, overflow: 'hidden', width: draw.interpolate({ inputRange: [0, 1], outputRange: [0, icon] }) }}>
            <Icon name="check" size={icon} color={C.surface} strokeWidth={2.6} />
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}
