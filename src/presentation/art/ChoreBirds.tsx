import type { ReactNode } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { Circle, Ellipse, G, Path, Rect, Svg } from 'react-native-svg';
import { useBlinks, useLoop, useStill } from '../components/motion';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';

const WIDE = 256, TALL = 128, GRIP = 34, BROOM = 116, MOP = 158;
const STEPS = Array.from({ length: 13 }, (_, i) => i / 12), swing = (degrees: number) => STEPS.map((step) => `${(Math.sin(step * 4 * Math.PI) * degrees).toFixed(2)}deg`);
const DUST = [[100, 114, 5], [90, 118, 3.5], [104, 106, 3.5]] as const, BUBBLES = [[[146, 98, 4.5], [170, 102, 3.5]], [[162, 96, 5.5], [178, 100, 3]]] as const;
const SHINES = [[[94, 17, 0.9], [236, 34, 0.7]], [[137, 48, 0.6], [18, 22, 0.7], [188, 16, 0.8]]] as const;

const Broom = () => (
  <G>
    <Rect x={112.5} y={18} width={7} height={70} rx={3.5} fill="#a8571a" /><Rect x={112.5} y={18} width={3} height={70} rx={1.5} fill="#cf8240" />
    <Path d="M104 86C108 82 124 82 128 86L138 114C130 119 102 119 94 114Z" fill="#ff9238" /><Path d="M116 90V113M106 91L101 112M126 91L131 112" stroke="#d96a00" strokeWidth={2.6} strokeLinecap="round" />
    <Rect x={102} y={81} width={28} height={9} rx={4.5} fill="#e01e63" />
  </G>
);
const Mop = () => (
  <G>
    <Rect x={154.5} y={20} width={7} height={68} rx={3.5} fill="#2b50f0" /><Rect x={154.5} y={20} width={3} height={68} rx={1.5} fill="#7f9bff" />
    <Path d="M147 87H169L179 107C180 116 171 118 169 111C168 119 159 119 158 112C157 119 148 119 147 111C145 118 136 116 137 107Z" fill="#fff" stroke="#b3c4ff" strokeWidth={2} strokeLinejoin="round" /><Path d="M152 91L148 107M158 91V108M164 91L168 107" stroke="#b3c4ff" strokeWidth={2.4} strokeLinecap="round" />
    <Rect x={144} y={81} width={28} height={9} rx={4.5} fill="#1d38b4" />
  </G>
);
const Shine = ({ x, y, size }: { x: number; y: number; size: number }) => <Path transform={`translate(${x} ${y}) scale(${size})`} d="M0 -13C1.5 -3 3 -1.5 13 0C3 1.5 1.5 3 0 13C-1.5 3 -3 1.5 -13 0C-3 -1.5 -1.5 -3 0 -13Z" fill="#fff" />;

type Props = { mine: Plume; theirs: Plume | null; busy: boolean; theirsBusy: boolean; width: number; alive?: boolean };
export function ChoreBirds({ mine, theirs, busy, theirsBusy, width, alive = true }: Props) {
  const still = useStill() || !alive, who = useBlinks(alive, 2), mops = !!theirs && theirsBusy, sweep = useLoop(2400, still || !(busy || mops)), shine = useLoop(2600, still || busy), height = Math.round((width * TALL) / WIDE);
  const layer = (key: string, art: ReactNode, style?: Animated.WithAnimatedValue<ViewStyle>) => <Animated.View key={key} style={[StyleSheet.absoluteFill, style]}><Svg width={width} height={height} viewBox={`0 0 ${WIDE} ${TALL}`}>{art}</Svg></Animated.View>;
  const tool = (key: string, x: number, art: ReactNode, moves: boolean, degrees: number) => layer(key, art, { transformOrigin: `${((x / WIDE) * 100).toFixed(1)}% ${((GRIP / TALL) * 100).toFixed(1)}%`, transform: [{ rotate: moves ? sweep.interpolate({ inputRange: STEPS, outputRange: swing(degrees) }) : '0deg' }] });
  return (
    <View aria-hidden style={{ width, height }}>
      {layer('birds', (
        <>
          <Ellipse cx={61} cy={119} rx={42} ry={5} fill="#451031" opacity={0.1} /><G transform="translate(61 78) scale(0.74)"><Bird plume={mine} asleep={!busy || who === 0} /></G>
          {theirs ? <><Ellipse cx={206} cy={119} rx={34} ry={4.5} fill="#451031" opacity={0.1} /><G transform="translate(206 85) scale(0.6)"><Bird plume={theirs} flip asleep={!theirsBusy || who === 1} /></G></> : null}
          {mops ? <Ellipse cx={MOP} cy={117} rx={30} ry={5} fill="#8fd6f7" /> : null}
        </>
      ))}
      {busy ? layer('dust', DUST.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill="#d99a26" />), { opacity: sweep.interpolate({ inputRange: [0, 0.2, 0.3, 0.48, 0.7, 0.8, 0.98, 1], outputRange: [0, 0, 0.9, 0, 0, 0.9, 0, 0] }), transform: [{ translateX: sweep.interpolate({ inputRange: [0, 0.2, 0.48, 0.5, 0.7, 0.98, 1], outputRange: [0, 0, -8, 0, 0, -8, 0] }) }] }) : null}
      {tool('broom', BROOM, <Broom />, busy, 10)}
      {theirs ? tool('mop', MOP, <Mop />, theirsBusy, 9) : null}
      {mops ? BUBBLES.map((bubbles, i) => layer(`bubbles${i}`, bubbles.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill="#fff" stroke="#6cc4ee" strokeWidth={1.6} />), { opacity: sweep.interpolate({ inputRange: i ? [0, 0.5, 0.6, 0.85, 1] : [0, 0.1, 0.35, 0.5, 1], outputRange: i ? [0, 0, 1, 1, 0] : [0, 1, 1, 0, 0] }), transform: [{ translateY: sweep.interpolate({ inputRange: [0, 0.5, 1], outputRange: i ? [0, 0, -height * 0.4] : [0, -height * 0.4, -height * 0.4] }) }] })) : null}
      {busy ? null : SHINES.map((shines, i) => layer(`shine${i}`, shines.map(([x, y, size]) => <Shine key={x} x={x} y={y} size={size} />), { opacity: shine.interpolate({ inputRange: [0, 0.5, 1], outputRange: i ? [0.25, 1, 0.25] : [1, 0.25, 1] }) }))}
    </View>
  );
}
