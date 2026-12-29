import { useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Path, Svg } from 'react-native-svg';
import { monthName } from '../../domain/calendar/dates';
import { goalPercent, type Goal } from '../../domain/goals/goals';
import { formatMoney } from '../../domain/money/money';
import { coinFor, coinsIn, type Growth, type Tale } from '../../domain/money/tale';
import type { Nest as Home } from '../../domain/nest/nest';
import { Balance, NIGHT } from '../art/Balance';
import { Bird } from '../art/Bird';
import { COIN, Coin, coinHeight } from '../art/Coin';
import { EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { GoalEgg } from '../art/GoalEgg';
import { KissCouple, useKiss } from '../art/KissCouple';
import { Couple, Heart, Nest, Scene } from '../art/Scene';
import { SPENT, monthAfter, monthBefore, savedText, shareText, versus } from '../copy/tale';
import { color, plumes, type Plume } from '../theme/theme';
import { Chip } from './icons';
import { NARROW } from './money';
import { Enter, NATIVE, useLoop, useStill } from './motion';
import { Text } from './ui';

// «top» y «bottom» son lo que ocupan arriba las rayitas y abajo los botones.
export type Room = { width: number; height: number; top: number; bottom: number };
export type StoryProps = { tale: Tale; nest: Home; goals: Goal[]; put: Record<string, number>; left: number | null; side: number; room: Room };

const GLIDE = 56, SLOW = 550, WAIT = 90, LOW = 700, COVER_CARD = 128, SPILL = 80;
const isLow = ({ height }: Room) => height < LOW;
const plumesOf = ({ me, partner }: Home): [Plume, Plume] => [plumes[me.bird.color], plumes[partner?.bird.color ?? 'gris']];
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type PartProps = { side: number; late?: number; style?: StyleProp<ViewStyle>; children: ReactNode };
const Part = ({ side, late = 0, style, children }: PartProps) => <Enter x={side * GLIDE} lasts={SLOW} delay={WAIT + late} style={style}>{children}</Enter>;

function Head({ title, note, side, room, tone = color.ink }: { title: string; note: string; side: number; room: Room; tone?: string }) {
  return (
    <Part side={side} style={{ paddingHorizontal: 22 }}>
      <Text weight="bold" size={isLow(room) ? 29 : 36} tone={tone} accessibilityRole="header" accessibilityLiveRegion="polite">{title}</Text>
      <Text weight="medium" size={isLow(room) ? 16 : 18} tone={tone} style={{ marginTop: 6 }}>{note}</Text>
    </Part>
  );
}

export function CoverBack({ nest, room }: Pick<StoryProps, 'nest' | 'room'>) {
  const focused = useIsFocused(), { time } = useKiss(focused && nest.partner !== null), [mine, theirs] = plumesOf(nest);
  const unit = 390 / room.width, from = (room.top + (isLow(room) ? 96 : 122)) * unit, to = (room.height - room.bottom - COVER_CARD - 8) * unit, free = to - from;
  const scale = Math.min(1.2, Math.max(0.6, free / 260)), nestY = to - 63 * scale - Math.max(6, (free - 170 * scale) * 0.4);
  return (
    <Scene fill clear height={room.height * unit} nestY={nestY} scale={scale} sun={[316, Math.max(from + 20, nestY - 180 * scale)]} label={nest.partner ? 'Los dos pajaritos en su nido' : 'Tu pajarito en su nido'}>
      {nest.partner ? <KissCouple mine={mine} theirs={theirs} time={time} /> : <><Bird x={136} y={236} plume={mine} /><PeekingEgg x={256} y={240} flip look={EGG_YELLOW} /></>}
    </Scene>
  );
}

function Grown({ share, back, fill }: { share: number; back: string; fill: string }) {
  const still = useStill(), [width] = useState(() => new Animated.Value(0));
  useEffect(() => { Animated.timing(width, { toValue: share, duration: still ? 0 : 900, delay: still ? 0 : 350, useNativeDriver: false }).start(); }, [width, share, still]);
  return <View style={[styles.track, { backgroundColor: back }]}><Animated.View style={{ height: 12, borderRadius: 6, backgroundColor: fill, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /></View>;
}

const Figure = ({ name, value, end = false, tone }: { name: string; value: string; end?: boolean; tone?: string }) => (
  <View style={[{ flexShrink: 1 }, end && { alignItems: 'flex-end' }]}><Text size={15}>{name}</Text><Text weight="bold" size={25} tone={tone}>{value}</Text></View>
);

export function Cover({ tale, left, side, room }: StoryProps) {
  const { spent, count } = tale, next = monthAfter(tale);
  return (
    <>
      <Head side={side} room={room} title={`Así nos fue en ${monthName(tale.month)}`} note="Lo de los dos, contado con dibujitos." />
      <View style={{ flex: 1 }} />
      <Part side={side} late={100} style={[styles.card, { minHeight: COVER_CARD }]}>
        <View style={styles.between}>
          <Figure name="Gastamos" value={formatMoney(spent)} />
          {left === null ? <Figure end name="En total" value={count === 1 ? '1 gasto' : `${count} gastos`} /> : <Figure end name={left < 0 ? 'Nos pasamos por' : 'Nos sobraron'} value={formatMoney(Math.abs(left))} tone={left < 0 ? color.danger : color.ink} />}
        </View>
        {left === null ? null : <><Grown share={spent / Math.max(1, spent + Math.max(0, left))} back={color.yellow} fill={color.blue} /><Text size={15}>{left < 0 ? `El fondo de ${next} arrancó con eso menos.` : left ? `Lo que sobró pasó al fondo de ${next}.` : 'Quedamos en ceros, justicos.'}</Text></>}
      </Part>
    </>
  );
}

const LID = 78, DROP = 90, EACH = 65, FALLS = 280, LEANS = [0, 2, -1, 1.5, -2, 0.5, -1.5];

function Tower({ coins, tall, delay }: { coins: number; tall: number; delay: number }) {
  const still = useStill(), lasts = (coins - 1) * EACH + FALLS, [time] = useState(() => new Animated.Value(0)), box = coinHeight(tall);
  useEffect(() => { Animated.timing(time, { toValue: 1, duration: still ? 0 : lasts, delay: still ? 0 : delay, easing: Easing.linear, useNativeDriver: NATIVE }).start(); }, [time, lasts, delay, still]);
  return (
    <View style={{ width: COIN.width, height: (coins - 1) * tall + box }}>
      {Array.from({ length: coins }, (_, i) => {
        // Cae cada vez más rápido y rebota apenitas al tocar la de abajo.
        const from = (i * EACH) / lasts, land = from + (FALLS * 0.7) / lasts, end = from + FALLS / lasts, range = [from, from + (FALLS * 0.35) / lasts, land, (land + end) / 2, end];
        const top = time.interpolate({ inputRange: range, outputRange: [-DROP, -DROP * 0.72, 0, -3, 0], extrapolate: 'clamp' }), shown = time.interpolate({ inputRange: range.slice(0, 2), outputRange: [0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View key={i} style={[styles.coin, { bottom: i * tall, opacity: shown, transform: [{ translateX: LEANS[i % LEANS.length]! }, { translateY: top }] }]}>
            <Svg width={COIN.width} height={box} viewBox={`0 0 ${COIN.width} ${box}`}><Coin tall={tall} crowned={i === coins - 1} /></Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

export function Piles({ tale, side, room }: StoryProps) {
  const [space, setSpace] = useState(0), coin = coinFor(tale.piles), towers = tale.piles.map((pile) => ({ ...pile, coins: coinsIn(pile.amount, coin) })), most = Math.max(1, ...towers.map(({ coins }) => coins));
  const tall = Math.max(4, Math.min(14, (space - LID - coinHeight(0)) / most)), narrow = room.width < NARROW;
  return (
    <>
      <Head side={side} room={room} title="¿En qué se nos fue?" note={`Cada moneda son ${formatMoney(coin)}.`} />
      <View onLayout={({ nativeEvent: { layout } }) => setSpace(layout.height)} style={styles.towers}>
        {space ? towers.map(({ on, amount, coins }, i) => (
          <View key={on} style={styles.tower}>
            <Enter y={10} zoom={0.6} delay={120 + i * 110 + coins * EACH} style={{ alignItems: 'center' }}>
              <View style={styles.badge}><Chip icon={SPENT[on].icon} size={44} /></View>
              <Text weight="bold" size={narrow ? 13 : 15} numberOfLines={1} style={{ marginTop: 5, marginBottom: 5 }}>{formatMoney(amount)}</Text>
            </Enter>
            <Tower coins={coins} tall={tall} delay={120 + i * 110} />
          </View>
        )) : null}
      </View>
      <View>
        <View aria-hidden style={[styles.hill, { bottom: -room.bottom }]}><Svg width="100%" height={46} viewBox="0 0 550 46" preserveAspectRatio="none"><Path d="M0 46C150 -14 400 -14 550 46Z" fill={color.green} /></Svg><View style={{ flex: 1, marginTop: -1, backgroundColor: color.green }} /></View>
        <View style={styles.names}>{tale.piles.map(({ on }) => <Text key={on} weight="semibold" size={narrow ? 13 : 16} numberOfLines={1} style={styles.name}>{SPENT[on].name}</Text>)}</View>
        <Part side={side} late={300} style={styles.card}><Text weight="semibold" size={isLow(room) ? 16 : 18}>{shareText(tale)}</Text></Part>
      </View>
    </>
  );
}

const UP = 'M12 19V5M6 11l6-6 6 6', DOWN = 'M12 5v14M6 13l6 6 6-6', GOOD = '#0b6e52', MORE = '#b3123f';

export function Change({ tale, nest, side, room }: StoryProps) {
  const { before, spent } = tale, last = monthBefore(tale), now = monthName(tale.month), [mine, theirs] = plumesOf(nest);
  if (!before) return null;
  const gap = spent - before.spent, few = isLow(room) ? 2 : 3, size = room.width < NARROW ? 14 : 16;
  return (
    <>
      <Head side={side} room={room} tone={color.white} title={`Gastamos ${versus(gap)}`} note={`que en ${last}.`} />
      <Part side={side} late={60} style={styles.balance}><Balance lean={gap} mine={mine} theirs={theirs} label={`Una balanza: ${last} ${formatMoney(before.spent)}, ${now} ${formatMoney(spent)}`} /></Part>
      <View style={[styles.night, { marginBottom: -room.bottom, paddingBottom: room.bottom }]}>
        <View style={[styles.between, { paddingHorizontal: 14, marginBottom: 14 }]}>
          {[[last, before.spent] as const, [now, spent] as const].map(([month, amount]) => <Part key={month} side={side} late={120} style={{ alignItems: 'center', minWidth: 110 }}><Text size={15} tone={color.white}>{capital(month)}</Text><Text weight="bold" size={20} tone={color.white}>{formatMoney(amount)}</Text></Part>)}
        </View>
        {before.changes.length ? (
          <Part side={side} late={220} style={[styles.card, { paddingVertical: 8, paddingHorizontal: 14 }]}>
            {before.changes.slice(0, few).map(({ on, amount }) => (
              <View key={on} style={styles.change}>
                <Chip icon={SPENT[on].icon} />
                <Text weight="semibold" size={size} style={{ flex: 1 }}>{SPENT[on].name}</Text>
                <Svg width={20} height={20} viewBox="0 0 24 24" aria-hidden><Path d={amount < 0 ? DOWN : UP} stroke={amount < 0 ? GOOD : MORE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
                <Text weight="semibold" size={size}>{versus(amount)}</Text>
              </View>
            ))}
          </Part>
        ) : null}
      </View>
    </>
  );
}

const FALL = 14_000, PAPERS = Array.from({ length: 18 }, (_, i) => ({ left: (i * 37) % 100, from: (i * 0.618) % 1, tint: [color.heart, color.white, color.blue, color.green, '#ff8a75'][i % 5]!, tall: i % 3 === 0 }));

export function PapersBack({ room: { height } }: Pick<StoryProps, 'room'>) {
  const still = useStill(), time = useLoop(FALL, still);
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {PAPERS.map(({ left, from, tint, tall }, i) => {
        const start = -20 + from * (height + 40), turn = Math.max(0.0001, 1 - from);
        // Cada papelito arranca en su altura, llega abajo y vuelve a entrar por arriba.
        const top = time.interpolate({ inputRange: [0, turn, Math.min(1, turn + 0.0001), 1.0001], outputRange: [start, height + 20, -20, start] });
        return <Animated.View key={i} style={{ position: 'absolute', left: `${left}%`, top: 0, width: tall ? 8 : 10, height: tall ? 15 : 10, borderRadius: tall ? 3 : 5, backgroundColor: tint, opacity: 0.8, transform: [{ translateY: top }, { rotate: `${i * 43}deg` }] }} />;
      })}
    </View>
  );
}

// Arranca como estaba antes de ponerle y se llena a la vista hasta como terminó el mes.
function GrowingEgg({ goal, amount, put, wait }: { goal: Goal; amount: number; put: number; wait: number }) {
  const end = Math.max(0, goal.saved - put), at = (saved: number) => goalPercent({ saved: Math.max(0, saved), target: goal.target }), [full, setFull] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setFull(true), wait); return () => clearTimeout(timer); }, [wait]);
  return <GoalEgg accessory={goal.accessory} color={goal.color} percent={at(full ? end : end - amount)} width={76} />;
}

function EggOf({ growth: { goalId, name, amount }, goals, put, wait }: { growth: Growth; wait: number } & Pick<StoryProps, 'goals' | 'put'>) {
  const goal = goals.find(({ id }) => id === goalId);
  return (
    <>
      {goal ? <GrowingEgg goal={goal} amount={amount} put={put[goal.id] ?? 0} wait={wait} /> : <GoalEgg accessory="nada" color={color.yellow} percent={50} width={76} />}
      <Text weight="semibold" size={15} numberOfLines={2} style={{ marginTop: 6, textAlign: 'center', lineHeight: 18 }}>{goal?.name ?? name}</Text>
      <Text weight="bold" size={17}>{formatMoney(amount)}</Text>
    </>
  );
}

export function Eggs({ tale, nest, goals, put, side, room }: StoryProps) {
  const { saved, eggs } = tale, shown = eggs.slice(0, 3), others = eggs.length - shown.length, [mine, theirs] = plumesOf(nest);
  return (
    <>
      <Head side={side} room={room} title={saved ? `Ahorramos ${formatMoney(saved)}` : 'Los huevitos descansaron'} note={savedText(tale)} />
      <Part side={side} late={80} style={{ flex: 1, minHeight: 0, justifyContent: 'center', maxHeight: 340 }}>
        <Svg aria-hidden width="100%" height="100%" viewBox="36 138 320 200">
          {nest.partner ? <Couple mine={mine} theirs={theirs} asleep={!saved} /> : <><Bird x={136} y={236} plume={mine} asleep={!saved} /><PeekingEgg x={256} y={240} flip look={EGG_YELLOW} /><Heart x={196} y={176} scale={1.4} /></>}<Nest />
        </Svg>
      </Part>
      <Part side={side} late={160} style={styles.card}>
        <Text weight="bold" size={20}>{saved ? 'Los huevitos que crecieron' : 'Este mes les puede ir mejor'}</Text>
        {saved ? (
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
            {shown.map((growth, i) => <Enter key={growth.goalId ?? growth.name} zoom={0.5} lasts={500} delay={260 + i * 130} style={{ flex: 1, minWidth: 0, alignItems: 'center' }}><EggOf growth={growth} goals={goals} put={put} wait={900 + i * 130} /></Enter>)}
          </View>
        ) : <Text style={{ marginTop: 4 }}>En Metas escogen cuánto ponerle a cada uno.</Text>}
        {others > 0 ? <Text size={15} tone={color.soft} style={{ marginTop: 8, textAlign: 'center' }}>{others === 1 ? 'Y otro más.' : `Y otros ${others} más.`}</Text> : null}
      </Part>
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, paddingVertical: 14, paddingHorizontal: 18, gap: 8, borderRadius: 28, backgroundColor: color.white },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  towers: { flex: 1, minHeight: 0, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 14, marginBottom: -22, overflow: 'hidden', zIndex: 1 },
  tower: { flex: 1, minWidth: 0, alignItems: 'center' },
  coin: { position: 'absolute', left: 0 },
  badge: { borderRadius: 16, backgroundColor: color.white },
  hill: { position: 'absolute', left: -SPILL, right: -SPILL, top: 0 },
  names: { flexDirection: 'row', paddingHorizontal: 14, paddingTop: 30, paddingBottom: 14 },
  name: { flex: 1, textAlign: 'center' },
  balance: { flex: 1, minHeight: 0, maxHeight: 340, marginHorizontal: -SPILL },
  night: { marginTop: -1, marginHorizontal: -SPILL, paddingHorizontal: SPILL, backgroundColor: NIGHT },
  change: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
});
