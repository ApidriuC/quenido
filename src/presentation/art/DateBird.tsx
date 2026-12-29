import { Animated, View } from 'react-native';
import { Svg } from 'react-native-svg';
import { along, useBlinks, useGesture } from '../components/motion';
import type { Plume } from '../theme/theme';
import { BirdIcon } from './Bird';
import { IDLE_LASTS, IDLE_REST, idlePose, letterPose } from './idle';
import { Lively, SPAN } from './Lively';
import { Heart } from './Scene';

const HEART = 16, CLIMB = 14;

export function DateBird({ plume, size, alive }: { plume: Plume; size: number; alive: boolean }) {
  const time = useGesture(IDLE_LASTS, IDLE_REST, alive), shut = useBlinks(alive) === 0;
  return (
    <View aria-hidden pointerEvents="none">
      <Animated.View style={{ position: 'absolute', left: size * 0.62, top: -2, opacity: along(time, (at) => letterPose(at).glow), transform: [{ translateY: along(time, (at) => -letterPose(at).rise * CLIMB) }] }}><Svg width={HEART} height={HEART} viewBox="-13 -13 26 26"><Heart x={0} y={1} scale={1.2} /></Svg></Animated.View>
      <Lively time={time} pose={idlePose} unit={size / SPAN}><BirdIcon plume={plume} size={size} asleep={shut} /></Lively>
    </View>
  );
}
