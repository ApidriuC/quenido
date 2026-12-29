import { Animated } from 'react-native';
import { BITS, bitPose, signPose } from '../art/confetti';
import { color } from '../theme/theme';

const FRAMES = 48, HIGHEST = 0.3, PAPERS = [color.yellow, color.blue, color.heart, color.mint, '#ff8a75'];
const TIMES = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES), PATHS = Array.from({ length: BITS }, (_, bit) => TIMES.map((at) => bitPose(bit, at)));
export const SIGN = TIMES.map(signPose);

export const follow = <T extends number | string>(time: Animated.Value, values: T[]) => time.interpolate({ inputRange: TIMES, outputRange: values as number[] });

export function Confetti({ time, still }: { time: Animated.Value; still: boolean }) {
  return PATHS.map((path, bit) => {
    const rest = bitPose(bit, HIGHEST), move = still ? [{ translateX: rest.x }, { translateY: rest.y }, { rotate: `${rest.turn}deg` }] : [
      { translateX: follow(time, path.map((pose) => pose.x)) }, { translateY: follow(time, path.map((pose) => pose.y)) }, { rotate: follow(time, path.map((pose) => `${pose.turn}deg`)) }, { scaleX: follow(time, path.map((pose) => pose.flip * pose.size)) }, { scaleY: follow(time, path.map((pose) => pose.size)) },
    ];
    return <Animated.View key={bit} style={{ position: 'absolute', width: bit % 2 ? 10 : 13, height: bit % 3 ? 10 : 17, borderRadius: bit % 3 ? 6 : 3, backgroundColor: PAPERS[bit % PAPERS.length], opacity: follow(time, (still ? SIGN : path).map((pose) => pose.glow)), transform: move }} />;
  });
}
