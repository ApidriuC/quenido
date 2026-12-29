import { Animated, StyleSheet, View } from 'react-native';
import { G, Path, Rect, Svg } from 'react-native-svg';
import { along, alongTurn, useBlinks, useGesture } from '../components/motion';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';
import { IDLE_LASTS, IDLE_REST, idlePose, letterPose } from './idle';
import { Lively } from './Lively';
import { Heart } from './Scene';

const WIDE = 140, TALL = 104, CLIMB = 34;

export function MailBird({ plume, width, alive }: { plume: Plume; width: number; alive: boolean }) {
  const time = useGesture(IDLE_LASTS, IDLE_REST, alive), shut = useBlinks(alive) === 0, unit = width / WIDE, box = { width, height: TALL * unit, viewBox: `0 0 ${WIDE} ${TALL}` };
  return (
    <View aria-hidden style={{ width, height: TALL * unit }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: along(time, (at) => letterPose(at).glow), transform: [{ translateY: along(time, (at) => -letterPose(at).rise * CLIMB * unit) }] }]}><Svg {...box}><Heart x={122} y={48} scale={0.8} /></Svg></Animated.View>
      <Lively time={time} pose={idlePose} unit={unit * 0.72} foot="51% 95%" style={StyleSheet.absoluteFill}>
        <Svg {...box} style={StyleSheet.absoluteFill}><G transform="scale(0.72)"><Bird x={100} y={82} plume={plume} asleep={shut} /></G></Svg>
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '78% 56%', transform: [{ rotate: alongTurn(time, (at) => letterPose(at).turn) }] }]}><Svg {...box}><G transform="scale(0.72) rotate(8 170 96)"><Rect x={146} y={76} width={46} height={32} rx={5} fill="#fff" /><Path d="M146 79l23 16 23-16" stroke="#e01e63" strokeWidth={3} fill="none" /></G></Svg></Animated.View>
      </Lively>
    </View>
  );
}
