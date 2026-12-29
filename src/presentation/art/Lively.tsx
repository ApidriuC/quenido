import { useEffect, useState, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { G } from 'react-native-svg';
import { along, alongTurn, useBlinks, useGesture } from '../components/motion';
import type { Plume } from '../theme/theme';
import { Bird, BirdIcon } from './Bird';
import { IDLE_LASTS, IDLE_REST, idlePose, type Pose } from './idle';

// Cuánto mide el dibujo de un pajarito y dónde tiene las patas.
export const SPAN = 168;
const FOOT = '50% 89%', FEET = 56;

type LivelyProps = { time: Animated.Value; pose: (at: number) => Pose; unit: number; foot?: string; style?: StyleProp<ViewStyle>; children: ReactNode };
export const Lively = ({ time, pose, unit, foot = FOOT, style, children }: LivelyProps) => (
  <Animated.View style={[style, { transformOrigin: foot, transform: [{ translateY: along(time, (at) => -pose(at).hop * unit) }, { rotate: alongTurn(time, (at) => pose(at).lean) }, { scaleY: along(time, (at) => pose(at).squash) }] }]}>{children}</Animated.View>
);

type LiveBirdProps = { plume: Plume; size: number; alive: boolean; flip?: boolean; late?: number };
export function LiveBird({ plume, size, alive, flip, late = 0 }: LiveBirdProps) {
  const time = useGesture(IDLE_LASTS, IDLE_REST, alive), shut = useBlinks(alive) === 0;
  return <Lively time={time} pose={(at) => idlePose(at, late)} unit={size / SPAN}><BirdIcon plume={plume} size={size} flip={flip} asleep={shut} /></Lively>;
}

// Dentro de un paisaje todo es un solo dibujo, así que la postura se calcula cuadro a cuadro.
export function useIdle(alive: boolean) {
  const time = useGesture(IDLE_LASTS, IDLE_REST, alive, false), [at, setAt] = useState(0);
  useEffect(() => { const id = time.addListener(({ value }) => setAt(value)); return () => time.removeListener(id); }, [time]);
  return at;
}

export const stand = ({ lean, hop, squash }: Pose, x: number, y: number, side: 1 | -1 = 1) => {
  const foot = y + FEET;
  return `translate(0 ${-hop}) rotate(${lean * side} ${x} ${foot}) translate(0 ${foot * (1 - squash)}) scale(1 ${squash})`;
};

type NestBirdProps = { x: number; y: number; plume: Plume; alive: boolean; crowned?: boolean };
export function NestBird({ x, y, plume, alive, crowned }: NestBirdProps) {
  const at = useIdle(alive), shut = useBlinks(alive) === 0;
  return <G transform={stand(idlePose(at), x, y)}><Bird x={x} y={y} plume={plume} asleep={shut} crowned={crowned} /></G>;
}
