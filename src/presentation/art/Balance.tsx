import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Circle, Ellipse, G, Path, Rect, Svg } from 'react-native-svg';
import { NATIVE, useLoop, useStill } from '../components/motion';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';
import { Heart } from './Scene';

export const NIGHT = '#1c37b0';
// El eje queda justo en el centro del cuadro, para que la tabla gire sobre él.
const BOX = '-80 58 550 196', TILT = 6, INK = '#2b0a20', EDGE = '#b06400';
const CLOTH = {
  last: { main: '#ff9cc3', dark: '#e8558f', light: '#ffd0e1', deep: '#a02a5c' },
  now: { main: '#7fdcc0', dark: '#2fa583', light: '#d5f7ea', deep: '#186b53' },
};
const STARS = [[[6, 96, 1], [142, 78, 0.6], [386, 84, 0.8], [-44, 128, 0.7], [452, 120, 0.9]], [[22, 72, 0.6], [252, 74, 0.8], [372, 122, 0.6], [-20, 80, 0.8], [428, 78, 0.6]]] as const;
const STEPS = Array.from({ length: 13 }, (_, i) => i / 12), SWING = STEPS.map((step) => `${(Math.sin(step * 2 * Math.PI) * 0.9).toFixed(3)}deg`);

const Star = ({ x, y, size }: { x: number; y: number; size: number }) => <Path transform={`translate(${x} ${y}) scale(${size})`} d="M0 -9C1 -2 2 -1 9 0C2 1 1 2 0 9C-1 2 -2 1 -9 0C-2 -1 -1 -2 0 -9Z" fill="#fff3c9" />;
const Flower = ({ x, y, fill }: { x: number; y: number; fill: string }) => (
  <G transform={`translate(${x} ${y})`}><Path d="M0 3V14" stroke="#4a6bff" strokeWidth={2.4} strokeLinecap="round" />{[0, 72, 144, 216, 288].map((turn) => <Circle key={turn} cx={0} cy={-4} r={3.2} fill={fill} transform={`rotate(${turn})`} />)}<Circle cx={0} cy={0} r={2.6} fill="#ffd63d" /></G>
);
const Money = ({ x, y }: { x: number; y: number }) => <G transform={`translate(${x} ${y})`}><Circle cx={0} cy={0} r={12} fill="#ffd34d" stroke={EDGE} strokeWidth={1.8} /><Circle cx={0} cy={0} r={8.2} fill="#ffe68a" stroke="#eda100" strokeWidth={1.4} /><Heart x={0} y={1} scale={0.55} /></G>;

type Weight = 'heavy' | 'light' | 'same';
const FACES: Record<Weight, { eyes: string; mouth: string }> = {
  heavy: { eyes: 'M-19 -30L-11 -26L-19 -22M19 -30L11 -26L19 -22', mouth: 'M-7 -14Q-3.5 -19 0 -14T7 -14' },
  light: { eyes: 'M-19 -24Q-14.5 -31 -10 -24M10 -24Q14.5 -31 19 -24', mouth: 'M-6 -18Q0 -9 6 -18' },
  same: { eyes: 'M-14.5 -26V-25.5M14.5 -26V-25.5', mouth: 'M-5 -18Q0 -13 5 -18' },
};

function Sack({ x, cloth, weight }: { x: number; cloth: (typeof CLOTH)['now']; weight: Weight }) {
  const { eyes, mouth } = FACES[weight], heavy = weight === 'heavy';
  return (
    <G transform={`translate(${x} 150) scale(${heavy ? 1.03 : weight === 'light' ? 0.88 : 0.96})`}>
      <Ellipse cx={0} cy={-57} rx={31} ry={9} fill={cloth.deep} />
      {weight === 'light' ? null : <Money x={0} y={-74} />}<Money x={-14} y={-65} /><Money x={13} y={-66} />
      <Path d="M-30 -57C-47 -40 -48 -22 -42 -10C-39 -3 -34 0 -27 0H27C34 0 39 -3 42 -10C48 -22 47 -40 30 -57C18 -49 -18 -49 -30 -57Z" fill={cloth.main} />
      <Path d="M30 -57C47 -40 48 -22 42 -10C39 -3 34 0 27 0H-27C-32 0 -36 -2 -39 -5C-6 -3 30 -14 30 -57Z" fill={cloth.dark} opacity={0.38} />
      <Path d="M-37 -34C-39.5 -28 -39.5 -22 -38 -17" stroke={cloth.light} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <Path d="M-34 -60C-20 -50 20 -50 34 -60C38 -54 36 -48 31 -45C19 -38 -19 -38 -31 -45C-36 -48 -38 -54 -34 -60Z" fill={cloth.light} />
      <Path d="M-28 -50C-15 -43.5 15 -43.5 28 -50" stroke={cloth.dark} strokeWidth={1.8} strokeLinecap="round" strokeDasharray="3 4" fill="none" />
      <Ellipse cx={-25} cy={-17} rx={5.5} ry={3.6} fill="#ff4f8b" opacity={0.75} /><Ellipse cx={25} cy={-17} rx={5.5} ry={3.6} fill="#ff4f8b" opacity={0.75} />
      <Path d={eyes} stroke={INK} strokeWidth={weight === 'same' ? 7 : 3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Path d={mouth} stroke={INK} strokeWidth={2.8} strokeLinecap="round" fill="none" />
      {heavy ? <Path d="M34 -43C39 -36 40 -33 38 -30A4.6 4.6 0 0 1 30 -31C29.5 -34 32 -38 34 -43Z" fill="#d6ecff" stroke="#5aa9e6" strokeWidth={1.4} /> : null}
    </G>
  );
}

type Props = { lean: number; mine: Plume; theirs: Plume; label: string };
export function Balance({ lean, mine, theirs, label }: Props) {
  const still = useStill(), [turn] = useState(() => new Animated.Value(0)), rock = useLoop(4600, still), shine = useLoop(3200, still);
  useEffect(() => { Animated.timing(turn, { toValue: 1, duration: still ? 0 : 1500, delay: still ? 0 : 200, easing: Easing.out(Easing.elastic(1.4)), useNativeDriver: NATIVE }).start(); }, [turn, still]);
  const end = Math.sign(lean) * TILT, start = end ? -end : TILT, twinkle = (low: number, high: number) => shine.interpolate({ inputRange: [0, 0.5, 1], outputRange: [high, low, high] });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flex: 1 }}>
      <Svg width="100%" height="100%" viewBox={BOX} style={StyleSheet.absoluteFill}>
        <Circle cx={195} cy={118} r={58} fill="#fff3c9" /><Circle cx={164} cy={80} r={6} fill="#f7dc98" /><Circle cx={226} cy={78} r={5} fill="#f7dc98" /><Circle cx={196} cy={72} r={3.5} fill="#f7dc98" />
        <Path d="M-1000 300C-500 180 -140 200 60 214S360 176 560 196S1000 250 1400 300V2000H-1000Z" fill="#2443cf" />
      </Svg>
      {STARS.map((stars, i) => <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: i ? twinkle(1, 0.3) : twinkle(0.3, 1) }]}><Svg width="100%" height="100%" viewBox={BOX}>{stars.map(([x, y, size]) => <Star key={x} x={x} y={y} size={size} />)}</Svg></Animated.View>)}
      <Svg width="100%" height="100%" viewBox={BOX} style={StyleSheet.absoluteFill}>
        <Path d="M-1000 330C-600 236 -200 222 195 222S1000 236 1400 330V2000H-1000Z" fill={NIGHT} />
        <Path d="M195 154C203 154 207 160 210 167L231 215C234 223 230 227 223 227H167C160 227 156 223 159 215L180 167C183 160 187 154 195 154Z" fill="#ff6148" /><Path d="M195 154C203 154 207 160 210 167L231 215C234 223 230 227 223 227H203C213 214 208 180 195 154Z" fill="#d13a2a" opacity={0.55} />
        <Flower x={132} y={219} fill="#ff9cc3" /><Flower x={114} y={225} fill="#ffffff" /><Flower x={268} y={220} fill="#ffffff" /><Flower x={287} y={226} fill="#ff9cc3" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: rock.interpolate({ inputRange: STEPS, outputRange: SWING }) }] }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: [`${start}deg`, `${end}deg`] }) }] }]}>
          <Svg width="100%" height="100%" viewBox={BOX}>
            <Sack x={76} cloth={CLOTH.last} weight={end < 0 ? 'heavy' : end ? 'light' : 'same'} /><Sack x={314} cloth={CLOTH.now} weight={end > 0 ? 'heavy' : end ? 'light' : 'same'} />
            <Rect x={20} y={149} width={350} height={16} rx={8} fill="#e39a55" /><Path d="M20 157H370A8 8 0 0 1 362 165H28A8 8 0 0 1 20 157Z" fill="#b8692e" />
            <Path d="M50 153.5H150M242 153.5H340" stroke="#f6c48c" strokeWidth={2.2} strokeLinecap="round" /><Path d="M28 149H38V165H28A8 8 0 0 1 28 149ZM362 149H352V165H362A8 8 0 0 0 362 149Z" fill="#ffd63d" />
            <G transform="translate(168 115) scale(0.56)"><Bird plume={mine} /></G><G transform="translate(222 115) scale(0.56)"><Bird plume={theirs} flip /></G>
            <Circle cx={195} cy={157} r={10} fill="#ffd34d" stroke={EDGE} strokeWidth={2} /><Heart x={195} y={158} scale={0.62} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
