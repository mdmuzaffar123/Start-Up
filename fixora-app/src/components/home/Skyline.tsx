import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { color as C } from '@/theme/tokens';

const NIGHT = { back: '#0A6457', front: '#0E7466', window: '#FFC48A', leaf: '#11897A' };
const DAY = { back: '#D5E7E0', front: '#B4D5CA', window: C.surface, leaf: '#8FC2B2' };

/** Fixora's own drawing of a neighbourhood. */
export function Skyline({ width, day }: { width: number; day?: boolean }) {
  const p = day ? DAY : NIGHT;
  const windows = (x: number, y: number, cols: number, rows: number, gap = 13) =>
    Array.from({ length: cols * rows }, (_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return <Rect key={`${x}/${i}`} x={x + col * gap} y={y + row * gap} width={6} height={7} rx={1} fill={p.window} opacity={(col * 3 + row * 5) % 4 ? 0.85 : 0.25} />;
    });
  return (
    <Svg width={width} height={width * 0.27} viewBox="0 0 400 108" accessible={false}>
      <G fill={p.back}>
        <Rect x={18} y={30} width={44} height={78} rx={3} />
        <Rect x={104} y={14} width={38} height={94} rx={3} />
        <Rect x={196} y={36} width={52} height={72} rx={3} />
        <Rect x={284} y={8} width={40} height={100} rx={3} />
        <Rect x={344} y={40} width={44} height={68} rx={3} />
        <Path d="M120 14V4h2v10zM303 8V0h2v8z" />
      </G>
      {windows(25, 40, 3, 4)}{windows(111, 24, 2, 5)}{windows(204, 46, 3, 3)}{windows(291, 18, 2, 6)}{windows(351, 50, 3, 3)}
      <G fill={p.front}>
        <Path d="M46 72 82 46l36 26v36H46z" />
        <Path d="M146 78l32-24 32 24v30h-64z" />
        <Path d="M232 70l34-25 34 25v38h-68z" />
        <Path d="M312 80l28-21 28 21v28h-56z" />
      </G>
      <G fill={p.window}>
        <Rect x={60} y={78} width={13} height={12} rx={1.5} /><Rect x={92} y={78} width={13} height={12} rx={1.5} />
        <Rect x={158} y={82} width={12} height={11} rx={1.5} /><Rect x={186} y={82} width={12} height={11} rx={1.5} />
        <Rect x={244} y={77} width={13} height={12} rx={1.5} /><Rect x={275} y={77} width={13} height={12} rx={1.5} />
        <Rect x={323} y={84} width={11} height={10} rx={1.5} /><Rect x={346} y={84} width={11} height={10} rx={1.5} />
      </G>
      <G fill={C.accent}>
        <Rect x={76} y={86} width={12} height={22} rx={1.5} /><Rect x={172} y={90} width={11} height={18} rx={1.5} />
        <Rect x={260} y={86} width={12} height={22} rx={1.5} /><Rect x={335} y={91} width={10} height={17} rx={1.5} />
      </G>
      <G fill={p.leaf}>
        <Circle cx={8} cy={94} r={14} /><Circle cx={130} cy={98} r={11} /><Circle cx={221} cy={98} r={11} /><Circle cx={305} cy={99} r={10} /><Circle cx={392} cy={95} r={14} />
      </G>
    </Svg>
  );
}
