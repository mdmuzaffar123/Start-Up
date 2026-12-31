import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { color as C, font } from '@/theme/tokens';
import { Text } from '@/components/ui';

/** Shown once as the app opens: a pin drops on the address we'll visit, then it all fades into Home. */
export function Arrival({ address, onDone }: { address: string; onDone: () => void }) {
  const pin = useRef(new Animated.Value(0)).current;
  const ripple = useRef(new Animated.Value(0)).current;
  const gone = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const a = Animated.sequence([
      Animated.spring(pin, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      Animated.timing(ripple, { toValue: 1, duration: 550, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(gone, { toValue: 1, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    a.start(({ finished }) => finished && done.current());
    return () => a.stop();
  }, [pin, ripple, gone]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brandDark, alignItems: 'center', justifyContent: 'center', padding: 40, opacity: gone.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}
    >
      <View style={{ width: 120, height: 104, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', bottom: 2, width: 70, height: 20, borderRadius: 35, borderWidth: 2, borderColor: C.brandMint, opacity: ripple.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.7] }) }] }} />
        <Animated.View style={{ marginBottom: 10, opacity: pin.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: pin.interpolate({ inputRange: [0, 1], outputRange: [-160, 0] }) }] }}>
          <Svg width={54} height={68} viewBox="0 0 54 68">
            <Path d="M27 67C15 50 4 40 4 26a23 23 0 0 1 46 0c0 14-11 24-23 41Z" fill={C.accent} />
            <Circle cx={27} cy={26} r={9} fill={C.surface} />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={{ alignItems: 'center', marginTop: 22, opacity: pin.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
        <Text variant="small" color={C.brandMint}>Serving you at</Text>
        <Text center color={C.surface} numberOfLines={2} style={{ fontFamily: font.display, fontSize: 21, lineHeight: 27, marginTop: 5 }}>{address}</Text>
      </Animated.View>
    </Animated.View>
  );
}
