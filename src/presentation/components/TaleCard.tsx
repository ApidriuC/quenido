import { useIsFocused, useRouter } from 'expo-router';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Circle, G, Path, Svg } from 'react-native-svg';
import { monthName } from '../../domain/calendar/dates';
import type { Nest } from '../../domain/nest/nest';
import { BirdIcon } from '../art/Bird';
import { Coin } from '../art/Coin';
import { PULSE_LASTS, hop, pulse } from '../art/heartbeat';
import { Cloud } from '../art/Scene';
import { color, plumes } from '../theme/theme';
import { NARROW } from './money';
import { useLoop, useStill } from './motion';
import { Text } from './ui';

const TALL = 146, WIDE = 1200, BIRD = 62, HEART = 34, STEPS = 68, TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
const HOPS = [0, 0.45].map((from) => TIMES.map((at) => -hop((at + from) % 1))), BEATS = TIMES.map(pulse);
const TOWERS = [{ right: 127, base: 130, coins: 3 }, { right: 84, base: 128, coins: 5 }, { right: 41, base: 128, coins: 3 }] as const;
const SMALL = 0.52, STEP = 7.5, LEAN = [0, 1.2, -0.8, 1, -1.2], topOf = ({ base, coins }: (typeof TOWERS)[number]) => base - 4 - coins * STEP;

export function TaleCard({ nest: { me, partner }, month }: { nest: Nest; month: number }) {
  const router = useRouter(), still = useStill(), seen = useIsFocused(), narrow = useWindowDimensions().width < NARROW, time = useLoop(PULSE_LASTS, still || !seen), shift = narrow ? -18 : 0;
  const follow = (values: number[]) => time.interpolate({ inputRange: TIMES, outputRange: values });
  const [first, middle, second] = TOWERS, birds = [{ at: first, plume: plumes[me.bird.color], flip: false }, { at: second, plume: plumes[partner?.bird.color ?? 'gris'], flip: true }];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ver el resumen de ${monthName(month)}`} onPress={() => router.push('/tale')} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View aria-hidden pointerEvents="none" style={[styles.art, { right: shift }]}>
        <Svg width={WIDE} height={TALL} viewBox={`${358 - WIDE} 0 ${WIDE} ${TALL}`}>
          <Circle cx={318} cy={40} r={32} fill="#ffb4d1" /><Circle cx={318} cy={40} r={19} fill={color.yellow} />{narrow ? null : <Cloud x={206} y={44} scale={0.36} />}
          <Path d="M-900 122C-700 86 -560 128 -380 108S-120 84 0 116S150 124 214 108C272 94 320 90 400 104V146H-900Z" fill={color.mint} /><Path d="M96 146C160 116 280 108 400 126V146Z" fill={color.green} />
          {TOWERS.map(({ right, base, coins }) => Array.from({ length: coins }, (_, i) => <G key={`${right} ${i}`} transform={`translate(${358 - right - 15.6 + LEAN[i % LEAN.length]!} ${base - 16.5 - i * STEP}) scale(${SMALL})`}><Coin tall={STEP / SMALL} crowned={i === coins - 1} /></G>))}
        </Svg>
        {birds.map(({ at, plume, flip }, i) => <Animated.View key={i} style={[styles.bit, { right: at.right - BIRD / 2, top: topOf(at) - BIRD * 0.9, transform: [{ translateY: still ? 0 : follow(HOPS[i]!) }] }]}><BirdIcon plume={plume} size={BIRD} flip={flip} /></Animated.View>)}
        <Animated.View style={[styles.bit, { right: middle.right - HEART / 2, top: topOf(middle) - HEART * 0.86, transform: [{ scale: still ? 1 : follow(BEATS) }] }]}><Svg width={HEART} height={HEART} viewBox="-13 -14 26 26"><Path d="M0 7C-12-1-8-11 0-5 8-11 12-1 0 7Z" fill={color.heart} /></Svg></Animated.View>
      </View>
      <View aria-hidden style={styles.dashes}>{[0, 1, 2, 3].map((i) => <View key={i} style={[styles.dash, i === 0 && { backgroundColor: color.white }]} />)}</View>
      <Text weight="bold" size={24} style={styles.title}>Así nos fue en {monthName(month)}</Text>
      <View style={styles.play}>
        <View style={styles.disc}><Svg width={12} height={13} viewBox="0 0 12 13" style={{ marginLeft: 2 }}><Path d="M1.5 1.5L10.5 6.5L1.5 11.5Z" fill={color.white} stroke={color.white} strokeWidth={2} strokeLinejoin="round" /></Svg></View>
        <Text weight="semibold" size={15}>{narrow ? 'Verlo' : 'Ver el resumen'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: TALL, paddingTop: 27, paddingBottom: 13, borderRadius: 28, overflow: 'hidden', justifyContent: 'space-between', backgroundColor: color.sky },
  art: { position: 'absolute', bottom: 0, width: WIDE, height: TALL },
  bit: { position: 'absolute' },
  dashes: { position: 'absolute', left: 18, right: 18, top: 12, flexDirection: 'row', gap: 5 },
  dash: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.45)' },
  title: { width: 200, marginLeft: 18 },
  play: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, marginLeft: 14, paddingLeft: 5, paddingRight: 14, borderRadius: 19, backgroundColor: color.white },
  disc: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: color.blue },
});
