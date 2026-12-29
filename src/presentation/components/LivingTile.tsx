import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Circle, Defs, LinearGradient, Path, Rect, Stop, Svg } from 'react-native-svg';
import { FLOATS, PULSE_LASTS, coinTurn, floatPose, pulse } from '../art/heartbeat';
import { color } from '../theme/theme';
import { useLoop, useStill } from './motion';
import { Text } from './ui';

const STEPS = 68, TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS), CLIMB = 92;
const PATHS = FLOATS.map(({ from }) => TIMES.map((at) => ({ ...floatPose(from, at), turn: coinTurn(from, at) }))), BEATS = TIMES.map(pulse);
const HEART = 'M0 7C-12-1-8-11 0-5 8-11 12-1 0 7Z';

const Heart = ({ size, fill, shine = false }: { size: number; fill: string; shine?: boolean }) => (
  <Svg width={size} height={size} viewBox="-10 -11 20 20"><Path d={HEART} fill={fill} />{shine ? <Path d="M-5.6 -4.6C-6.2 -3.4 -6 -2.2 -5.3 -1.2" stroke={color.white} strokeWidth={1.7} strokeLinecap="round" fill="none" /> : null}</Svg>
);
const Coin = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 20 20"><Circle cx={10} cy={10} r={9} fill="#ffab1a" stroke="#d97f00" strokeWidth={1.8} /><Path d="M6.4 7.2A4.8 4.8 0 0 1 10 5.2" stroke={color.white} strokeWidth={2} strokeLinecap="round" fill="none" /></Svg>
);

type TileProps = { title: string; value: string; small: number; big: number; style: StyleProp<ViewStyle>; onPress: () => void };
type LookProps = TileProps & { name: string; stops: [number, string][]; tone: string; back: ReactNode; bit: (size: number) => ReactNode; lanes: readonly number[]; turns?: boolean; front?: (beat: Animated.AnimatedInterpolation<number> | number) => ReactNode };

function LivingTile({ title, value, small, big, style, onPress, name, stops, tone, back, bit, lanes, turns = false, front }: LookProps) {
  const still = useStill(), seen = useIsFocused(), time = useLoop(PULSE_LASTS, still || !seen);
  const follow = (values: number[]) => time.interpolate({ inputRange: TIMES, outputRange: values });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${value}`} onPress={onPress} style={[style, styles.tile, { backgroundColor: stops[0]![1] }]}>
      <View aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Defs><LinearGradient id={name} x1="0" y1="0" x2="1" y2="1">{stops.map(([offset, tint]) => <Stop key={offset} offset={offset} stopColor={tint} />)}</LinearGradient></Defs>
          <Rect width={100} height={100} fill={`url(#${name})`} />
        </Svg>
        <View style={styles.back}>{back}</View>
        {FLOATS.map(({ size }, i) => {
          const path = PATHS[i]!, move = still ? null : { opacity: follow(path.map(({ glow }) => glow)), transform: [{ translateY: follow(path.map(({ rise }) => -rise * CLIMB)) }, { translateX: follow(path.map(({ sway }) => sway)) }, { scaleX: turns ? follow(path.map(({ turn }) => turn)) : 1 }] };
          return <Animated.View key={i} style={[{ position: 'absolute', left: `${lanes[i]!}%`, bottom: still ? 10 + i * 16 : -size, opacity: 0.5 }, move]}>{bit(size)}</Animated.View>;
        })}
        {front?.(still ? 1 : follow(BEATS))}
      </View>
      <Text size={small} tone={tone} numberOfLines={1} style={front && { marginRight: small * 1.9 }}>{title}</Text>
      <Text weight="bold" size={big} tone={tone} adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4 }}>{value}</Text>
    </Pressable>
  );
}

export const LoveTile = (props: TileProps) => (
  <LivingTile {...props} name="amor" tone={color.white} stops={[[0, '#cf1257'], [0.42, color.heart], [1, '#ff83ae']]} back={<Heart size={104} fill="rgba(255, 255, 255, 0.13)" />} bit={(size) => <Heart size={size} fill={color.pink} />} lanes={[60, 74, 86]}
    front={(scale) => <Animated.View style={[styles.front, { transform: [{ rotate: '12deg' }, { scale }] }]}><Heart size={props.small * 2.1} fill={color.blush} shine /></Animated.View>} />
);

export const SavingTile = (props: TileProps) => (
  <LivingTile {...props} name="ahorro" tone={color.ink} stops={[[0, '#ffe37a'], [0.5, color.yellow], [1, '#ffbe2e']]} turns bit={(size) => <Coin size={size} />} lanes={[78, 85, 91]}
    back={<Svg width={104} height={104} viewBox="0 0 20 20"><Circle cx={10} cy={10} r={8.6} fill="rgba(255, 255, 255, 0.2)" stroke="rgba(255, 255, 255, 0.22)" strokeWidth={1.6} /></Svg>} />
);

const styles = StyleSheet.create({
  tile: { overflow: 'hidden' },
  back: { position: 'absolute', right: -26, bottom: -38, transform: [{ rotate: '-14deg' }] },
  front: { position: 'absolute', right: 12, top: 9 },
});
