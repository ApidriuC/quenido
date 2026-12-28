import { Animated, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';
import { EGG_SHAPE } from '../art/GoalEgg';
import { useLoop, useStill } from './motion';

const LASTS = 1100, FRAMES = 30, HOP = 0.45, GAP = 0.17, HEIGHT = 9;
const TIMES = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES);

// Cada huevito repite el salto del anterior un poco más tarde.
const LIFTS = [0, 1, 2].map((egg) => TIMES.map((time) => { const at = (time - egg * GAP) / HOP; return at > 0 && at < 1 ? 4 * at * (1 - at) : 0; }));

export function LoadingEggs({ tone }: { tone: string }) {
  const still = useStill(), time = useLoop(LASTS);
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 7, paddingTop: 5 }}>
      {LIFTS.map((lifts, egg) => {
        const follow = (pose: (lift: number) => number) => time.interpolate({ inputRange: TIMES, outputRange: lifts.map(pose) });
        return (
          <Animated.View key={egg} style={{ opacity: follow((lift) => 0.65 + lift * 0.35), transform: [{ translateY: follow((lift) => (still ? 0 : -lift * HEIGHT)) }, { rotate: `${(egg - 1) * 10}deg` }] }}>
            <Svg width={12} height={15} viewBox="16 40 88 110"><Path d={EGG_SHAPE} fill={tone} /></Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}
