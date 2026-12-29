import type { ReactNode } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Ellipse, Svg } from 'react-native-svg';
import { BirdIcon } from '../art/Bird';
import { Clouds, HILLS, Hills, LAWN, Lawn, SKY } from '../art/Meadow';
import { coverWith } from '../theme/size';
import { color, plumes, type Plume } from '../theme/theme';
import { Enter, useLoop, useStill } from './motion';
import { Text } from './ui';

const HOPS = 8, HOP_LASTS = 850, FRAMES = 20, CROUCH = 0.22, LAND = 0.8;
const TIMES = Array.from({ length: HOPS * FRAMES + 1 }, (_, i) => i / (HOPS * FRAMES));

// En cada salto se agacha, sube, cae y se acomoda. El pasto solo corre mientras está en el aire, para que no patine.
const POSES = TIMES.map((_, i) => {
  const count = Math.floor(i / FRAMES), hop = (i % FRAMES) / FRAMES, air = Math.min(1, Math.max(0, (hop - CROUCH) / (LAND - CROUCH))), lift = 4 * air * (1 - air);
  const press = hop <= CROUCH ? Math.sin((Math.PI * hop) / CROUCH) : hop >= LAND ? Math.sin((Math.PI * (hop - LAND)) / (1 - LAND)) * 0.7 : 0;
  return { lift, press, lean: (count % 2 ? 1 : -1) * lift * 6, way: (count + air) / HOPS };
});
type Pose = (typeof POSES)[number];
const follow = (time: Animated.Value, pose: (at: Pose) => number | string) => time.interpolate({ inputRange: TIMES, outputRange: POSES.map(pose) as number[] });

function Hopper({ time, size, plume }: { time: Animated.Value; size: number; plume: Plume }) {
  return (
    <>
      <Animated.View style={{ transformOrigin: '50% 95%', transform: [{ translateY: follow(time, ({ lift }) => -lift * size * 0.24) }, { rotate: follow(time, ({ lean }) => `${lean.toFixed(2)}deg`) }, { scaleX: follow(time, ({ press }) => 1 + press * 0.07) }, { scaleY: follow(time, ({ press, lift }) => 1 - press * 0.12 + lift * 0.03) }] }}>
        <BirdIcon plume={plume} size={size} />
      </Animated.View>
      <Animated.View style={{ marginTop: -size * 0.075, zIndex: -1, opacity: follow(time, ({ lift }) => 0.22 - lift * 0.1), transform: [{ scaleX: follow(time, ({ lift }) => 1 - lift * 0.4) }] }}>
        <Svg width={size * 0.56} height={size * 0.1} viewBox="0 0 56 10"><Ellipse cx={28} cy={5} rx={28} ry={5} fill={color.ink} /></Svg>
      </Animated.View>
    </>
  );
}

const DOTS = [0.15, 0.4, 0.65];

function Waiting({ box, children }: { box?: ViewStyle; children: ReactNode }) {
  const time = useLoop(1600);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Cargando" style={{ alignItems: 'center' }}>
      {children}
      <Enter y={8} style={[styles.word, box]}>
        <Text weight="semibold" size={19}>Cargando</Text>
        {DOTS.map((from) => <Animated.View key={from} style={{ opacity: time.interpolate({ inputRange: [0, from, from + 0.12, 0.92, 1], outputRange: [0, 0, 1, 1, 0] }) }}><Text weight="semibold" size={19}>.</Text></Animated.View>)}
      </Enter>
    </View>
  );
}

export function LoadingBird({ size, plume }: { size: number; plume: Plume }) {
  const still = useStill(), time = useLoop(HOPS * HOP_LASTS, still);
  return <View style={{ paddingTop: size * 0.24 }}><Waiting><Hopper time={time} size={size} plume={plume} /></Waiting></View>;
}

const TALL = 844, WIDE = 390, BIRD = 140, FEET = 514, MOST = 1.25;

export function LoadingScene({ stopped = false, children }: { stopped?: boolean; children?: ReactNode }) {
  const still = useStill(), quiet = still || stopped, { width, height } = useWindowDimensions(), scale = Math.max(Math.min(width / WIDE, MOST), height / TALL);
  const time = useLoop(HOPS * HOP_LASTS, quiet), breeze = useLoop(40_000, quiet), hills = useLoop(24_000, quiet);
  const left = (width - WIDE * scale) / 2, at = (y: number) => height / 2 + (y - TALL / 2) * scale, size = BIRD * scale, bird = <Hopper time={time} size={size} plume={plumes.azul} />;
  const sky = coverWith(SKY.width * scale, left, width), land = coverWith(HILLS.width * scale, left, width);
  const glide = (by: Animated.Value, strip: number) => ({ transform: [{ translateX: by.interpolate({ inputRange: [0, 1], outputRange: [0, -strip * scale] }) }] });
  return (
    <View style={styles.sky}>
      <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[styles.halo, { top: at(92), left: left + 235 * scale, width: 116 * scale, height: 116 * scale, borderRadius: 58 * scale }]}><View style={{ width: 72 * scale, height: 72 * scale, borderRadius: 36 * scale, backgroundColor: color.yellow }} /></View>
        <Animated.View style={[styles.strip, { top: at(SKY.top), left: sky.start }, glide(breeze, SKY.width)]}><Clouds scale={scale} times={sky.times} /></Animated.View>
        <Animated.View style={[styles.strip, { top: at(HILLS.top), left: land.start }, glide(hills, HILLS.width)]}><Hills scale={scale} times={land.times} /></Animated.View>
        <Animated.View style={[styles.strip, { top: at(LAWN.top), left: land.start, transform: [{ translateX: follow(time, ({ way }) => -way * LAWN.width * scale) }] }]}><Lawn scale={scale} times={land.times} /></Animated.View>
      </View>
      <View style={[styles.bird, { top: at(FEET) - size }]}>{children ? bird : <Waiting box={styles.sign}>{bird}</Waiting>}</View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { flex: 1, overflow: 'hidden', backgroundColor: color.sky },
  halo: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffb4d1' },
  strip: { position: 'absolute' },
  word: { flexDirection: 'row', marginTop: 10 },
  sign: { marginTop: 18, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 22, backgroundColor: color.white },
  bird: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
