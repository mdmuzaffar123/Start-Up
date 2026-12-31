import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { color as C } from '@/theme/tokens';

/** A professional on a scooter, for maps. */
export function Scooter() {
  return (
    <Svg width={30} height={24} viewBox="0 0 48 38" fill="none">
      {/* scooter */}
      <Circle cx={11} cy={31} r={5.5} fill="none" stroke={C.brand} strokeWidth={3} />
      <Circle cx={38} cy={31} r={5.5} fill="none" stroke={C.brand} strokeWidth={3} />
      <Path d="M11 31 H25" stroke={C.brand} strokeWidth={3} strokeLinecap="round" />
      <Path d="M25 31 L33 18" stroke={C.brand} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M30 18 H38" stroke={C.brand} strokeWidth={3} strokeLinecap="round" />
      <Path d="M33 18 L38 31" stroke={C.brand} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {/* rider */}
      <Circle cx={22} cy={9} r={4} fill={C.ink} />
      <Path d="M22 13 L25 23" stroke={C.ink} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M24 16 L32 18" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M25 23 L18 30" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M25 23 H18" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" />
    </Svg>
  );
}
