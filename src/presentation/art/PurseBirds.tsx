import { Animated, StyleSheet, View } from 'react-native';
import { Circle, Path, Svg } from 'react-native-svg';
import { along, useBlinks, useGesture } from '../components/motion';
import type { Plume } from '../theme/theme';
import { BirdIcon } from './Bird';
import { TOSS_LASTS, TOSS_REST, coinPose, tossPose } from './idle';
import { Lively, SPAN } from './Lively';

const COIN = 17, PAIR = 60, REACH = 48, LOW = 16, ONE = 112, HIGH = 34;

const Coin = () => <Svg width={COIN} height={COIN} viewBox="0 0 20 20"><Circle cx={10} cy={10} r={8.8} fill="#ffc22e" stroke="#c97500" strokeWidth={2} /><Path d="M6.4 7.4A4.8 4.8 0 0 1 10 5.2" stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" /></Svg>;

const place = (time: Animated.Value, shift: (at: number) => number, high: number) => ({
  opacity: along(time, (at) => coinPose(at).glow),
  transform: [{ translateX: along(time, shift) }, { translateY: along(time, (at) => -coinPose(at).rise * high) }, { scaleX: along(time, (at) => coinPose(at).turn) }],
});

export function PursePair({ mine, theirs, alive }: { mine: Plume; theirs: Plume; alive: boolean }) {
  const time = useGesture(TOSS_LASTS, TOSS_REST, alive), who = useBlinks(alive, 2), unit = PAIR / SPAN;
  return (
    <View style={styles.pair}>
      <Lively time={time} pose={(at) => tossPose(at, false)} unit={unit}><BirdIcon plume={mine} size={PAIR} asleep={who === 0} /></Lively>
      <Lively time={time} pose={(at) => { const { lean, ...rest } = tossPose(at, true); return { lean: -lean, ...rest }; }} unit={unit} style={{ marginLeft: -10 }}><BirdIcon plume={theirs} size={PAIR} flip asleep={who === 1} /></Lively>
      <Animated.View style={[styles.coin, { left: 31 - COIN / 2, top: -6 }, place(time, (at) => coinPose(at).side * REACH, LOW)]}><Coin /></Animated.View>
    </View>
  );
}

export function PurseBird({ plume, alive }: { plume: Plume; alive: boolean }) {
  const time = useGesture(TOSS_LASTS, TOSS_REST, alive), shut = useBlinks(alive) === 0;
  return (
    <View>
      <Lively time={time} pose={(at) => { const a = tossPose(at, false), b = tossPose(at, true); return { lean: -(a.lean + b.lean), hop: a.hop + b.hop, squash: a.squash + b.squash - 1 }; }} unit={ONE / SPAN}><BirdIcon plume={plume} size={ONE} flip asleep={shut} /></Lively>
      <Animated.View style={[styles.coin, { left: 1, top: 42 }, place(time, () => 0, HIGH)]}><Coin /></Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: 'row', marginRight: 16 }, coin: { position: 'absolute' } });
