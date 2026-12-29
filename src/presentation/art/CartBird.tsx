import type { ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Circle, G, Path, Rect, Svg } from 'react-native-svg';
import { along, alongTurn, useBlinks, useGesture } from '../components/motion';
import { color, type Plume } from '../theme/theme';
import { Bird } from './Bird';
import { PUSH_LASTS, PUSH_REST, pushPose } from './idle';

const WIDE = 176, TALL = 116, ROLL = 9;

const Food = () => (
  <>
    <Rect x={122} y={22} width={13} height={42} rx={6.5} fill="#e39a55" transform="rotate(-14 128 43)" />
    <Rect x={136} y={26} width={19} height={34} rx={3} fill="#fff" /><Rect x={136} y={38} width={19} height={10} fill={color.blue} />
    <Circle cx={163} cy={50} r={10} fill={color.heart} /><Path d="M163 41c0-6 4-8 8-8 0 5-3 8-8 8z" fill={color.green} />
  </>
);
const Cart = () => (
  <>
    <Path d="M114 56H174L166 88H122Z" fill={color.yellow} /><Path d="M118 70H171M130 57l4 30M157 57l-4 30" stroke="#dd9500" strokeWidth={3} strokeLinecap="round" />
    <Path d="M102 46H111L123 98H165" stroke={color.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Circle cx={129} cy={107} r={6} fill={color.ink} /><Circle cx={159} cy={107} r={6} fill={color.ink} />
  </>
);

export function CartBird({ plume, width, alive }: { plume: Plume; width: number; alive: boolean }) {
  const time = useGesture(PUSH_LASTS, PUSH_REST, alive), shut = useBlinks(alive) === 0, unit = width / WIDE, height = Math.round(TALL * unit);
  const layer = (art: ReactNode) => <Svg width={width} height={height} viewBox={`0 0 ${WIDE} ${TALL}`}>{art}</Svg>, roll = { translateX: along(time, (at) => pushPose(at).roll * ROLL) };
  return (
    <View aria-hidden style={{ width, height, marginRight: ROLL }}>
      <Animated.View style={[styles.layer, { transformOrigin: '38% 98%', transform: [roll, { translateY: along(time, (at) => -pushPose(at).step * unit) }, { rotate: alongTurn(time, (at) => pushPose(at).lean) }] }]}>{layer(<G transform="scale(0.72)"><Bird x={92} y={86} plume={plume} asleep={shut} /></G>)}</Animated.View>
      <Animated.View style={[styles.layer, { transform: [roll, { translateY: along(time, (at) => -pushPose(at).jump * unit) }] }]}>{layer(<Food />)}</Animated.View>
      <Animated.View style={[styles.layer, { transform: [roll] }]}>{layer(<Cart />)}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ layer: { ...StyleSheet.absoluteFill, overflow: 'visible' } });
