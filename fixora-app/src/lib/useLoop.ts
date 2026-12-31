import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';

/** A value that runs 0 → 1 over and over while `on`. */
export function useLoop(on: boolean, duration: number, { delay = 0, easing = Easing.linear } = {}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    v.setValue(0);
    // In the web preview a loop on the native driver plays only once.
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: Platform.OS !== 'web' }));
    const id = setTimeout(() => loop.start(), delay);
    return () => { clearTimeout(id); loop.stop(); };
  }, [on, v, duration, delay, easing]);
  return v;
}
