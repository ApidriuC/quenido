import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { G } from 'react-native-svg';
import { useStill } from '../components/motion';
import { EGG_BLUE, EGG_YELLOW, PeekingEgg } from './Egg';
import { Heart } from './Scene';
import { LATE, WAKE_LASTS, WINK_EVERY, WINK_LASTS, wakeHeart, wakePose, type WakePose } from './wake';

const PAUSE = 350;

const place = ({ lean, hop, squash }: WakePose, x: number, foot: number, side: 1 | -1) =>
  `translate(0 ${-hop}) rotate(${lean * side} ${x} ${foot}) translate(0 ${foot * (1 - squash)}) scale(1 ${squash})`;

export function WakingEggs() {
  const still = useStill(), [at, setAt] = useState(0), [wink, setWink] = useState(false);
  useEffect(() => {
    if (still) return;
    const time = new Animated.Value(0), id = time.addListener(({ value }) => setAt(value));
    let open: ReturnType<typeof setTimeout>, blinks: ReturnType<typeof setInterval>;
    Animated.timing(time, { toValue: 1, duration: WAKE_LASTS, delay: PAUSE, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
      if (finished) blinks = setInterval(() => { setWink(true); open = setTimeout(() => setWink(false), WINK_LASTS); }, WINK_EVERY);
    });
    return () => { time.removeListener(id); time.stopAnimation(); clearInterval(blinks); clearTimeout(open); };
  }, [still]);
  const now = still ? 1 : at, blue = wakePose(now), yellow = wakePose(now, LATE), { size, rise, glow } = wakeHeart(now), closed = wink && !still;
  return (
    <>
      <G transform={place(blue, 138, 290, 1)}><PeekingEgg x={138} y={236} look={EGG_BLUE} shut={blue.shut || closed} /></G>
      <G transform={place(yellow, 254, 292, -1)}><PeekingEgg x={254} y={238} flip look={EGG_YELLOW} shut={yellow.shut || closed} /></G>
      {size > 0 && glow > 0 ? <G opacity={glow}><Heart x={196} y={180 - rise * 14} scale={1.5 * size} /></G> : null}
    </>
  );
}
