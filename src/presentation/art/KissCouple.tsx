import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { G } from 'react-native-svg';
import { useStill } from '../components/motion';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';
import { KISS_LASTS, kissGate, kissPose } from './kiss';
import { Heart } from './Scene';

const SPARKS = [[-116, 2, 1.1, '#ffffff'], [-70, -24, 1.3, '#e01e63'], [-26, -46, 1, '#ffd63d'], [30, -48, 1.2, '#ffffff'], [76, -26, 1.1, '#ffd63d'], [120, 0, 1.3, '#e01e63']] as const;

const GREETS = 900;

// Se saludan solos una vez, cuando la pantalla ya se ve.
export function useKiss(seen: boolean) {
  const [time] = useState(() => new Animated.Value(0)), [open] = useState(() => kissGate(Date.now)), greeted = useRef(false);
  useEffect(() => () => time.stopAnimation(), [time]);
  const kiss = useCallback(() => {
    if (!open()) return;
    time.setValue(0);
    Animated.timing(time, { toValue: 1, duration: KISS_LASTS, easing: Easing.linear, useNativeDriver: false }).start();
  }, [time, open]);
  useEffect(() => {
    if (!seen || greeted.current) return;
    const timer = setTimeout(() => { greeted.current = true; kiss(); }, GREETS);
    return () => clearTimeout(timer);
  }, [seen, kiss]);
  return { time, kiss };
}

export function KissCouple({ mine, theirs, time, crowned }: { mine: Plume; theirs: Plume; time: Animated.Value; crowned?: boolean }) {
  const still = useStill(), [at, setAt] = useState(0);
  useEffect(() => { const id = time.addListener(({ value }) => setAt(value)); return () => time.removeListener(id); }, [time]);
  const { lean, step, shut, heart, rise } = still ? { ...kissPose(0), shut: kissPose(at).shut } : kissPose(at);
  return (
    <>
      <G transform={`translate(${step} 0) rotate(${lean} 136 292)`}><Bird x={136} y={236} plume={mine} asleep={shut} crowned={crowned} /></G>
      <G transform={`translate(${-step} 0) rotate(${-lean} 256 294)`}><Bird x={256} y={238} flip plume={theirs} asleep={shut} crowned={crowned} /></G>
      {rise > 0 && rise < 1 ? <G opacity={1 - rise * rise}>{SPARKS.map(([x, y, size, fill]) => <Heart key={x} x={196 + x * Math.sqrt(rise)} y={172 + y * Math.sqrt(rise)} scale={size * (0.5 + 0.5 * rise)} fill={fill} />)}</G> : null}
      <Heart x={196} y={176 - (heart - 1) * 8} scale={1.7 * heart} />
    </>
  );
}
