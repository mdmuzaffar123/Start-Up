import { Animated, Easing } from 'react-native';

/** Without the phone's own strip at the bottom of the screen. */
export const TAB_BAR_HEIGHT = 62;

/** 0 while the tab bar shows, 1 once it has slid away. Bars that float above it move along. */
export const tabBarAway = new Animated.Value(0);

let away = false;

export function slideTabBar(next: boolean) {
  if (away === next) return;
  away = next;
  Animated.timing(tabBarAway, {
    toValue: next ? 1 : 0,
    duration: next ? 220 : 300,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: true,
  }).start();
}
