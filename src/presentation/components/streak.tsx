import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { RESTS, type Decor } from '../../domain/streak/streak';
import { BirdIcon } from '../art/Bird';
import { DecorPicture } from '../art/decor';
import { Flame, Moon } from '../art/Flame';
import { DECOR_WORDS, dayLabel, daysText, decorLabel, leftText, markText, needText, restsText, streakNote } from '../copy/streak';
import { useCheer } from '../session/CheerProvider';
import { useNest, useSession } from '../session/SessionProvider';
import { useStreak } from '../session/StreakProvider';
import { useAction } from '../session/useAction';
import { color, plumes } from '../theme/theme';
import { NARROW } from './money';
import { Button, Card, ErrorText, Text } from './ui';

const LOOKS = [7_000, 20_000, 45_000], CAME = '#0c4a38', REST = '#7a3fe0';

export function StreakPill({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useRouter(), { partner } = useNest(), { view: { days } } = useStreak();
  if (!partner) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Nuestro nido: ${days ? `${daysText(days)} de racha` : 'sin racha'}`} onPress={() => router.navigate('/nest')} style={({ pressed }) => [styles.pill, pressed && { transform: [{ scale: 0.95 }] }, style]}><Flame size={28} lit={days > 0} /><Text weight="bold" size={17} maxFontSizeMultiplier={1.15}>{days}</Text></Pressable>;
}

// Recién avisada, la pareja suele entrar enseguida: se mira un par de veces más para que la racha suba de una vez.
function useArrival() {
  const { refresh, services: { sounds } } = useSession(), { partner } = useNest(), { streak: { theirs, nudged, on }, view: { days }, fresh } = useStreak(), cheer = useCheer(), focused = useIsFocused(), before = useRef(theirs), heard = useRef(''), waiting = nudged && !theirs && focused;
  useEffect(() => {
    if (!waiting) return;
    const timers = LOOKS.map((after) => setTimeout(() => void refresh(), after));
    return () => timers.forEach(clearTimeout);
  }, [waiting, refresh]);
  useEffect(() => {
    if (theirs && partner && focused && !fresh.length) {
      if (!before.current) cheer(`¡${partner.bird.name} ya entró! Van ${daysText(days)}`, 'streak'); else if (heard.current !== on) sounds.play('streak');
      heard.current = on;
    }
    before.current = theirs;
  }, [theirs, partner, focused, fresh, days, cheer, sounds, on]);
}

export function StreakCard() {
  const { services: { streak: service }, refresh } = useSession(), { me, partner } = useNest(), { streak, view } = useStreak(), form = useAction(), cheer = useCheer(), narrow = useWindowDimensions().width < NARROW, { days, week, restsLeft, together } = view;
  useArrival();
  const nudge = () => void form.run(() => service.nudge(), () => { cheer(`Le avisamos a ${partner?.bird.name}`); void refresh(); });
  const who = (name: string, plume: (typeof plumes)[keyof typeof plumes], text: string, came: boolean, flip = false) => (
    <View style={[styles.who, narrow && { gap: 2, paddingRight: 4 }]}><BirdIcon plume={plume} size={narrow ? 34 : 42} flip={flip} /><View style={{ flex: 1 }}><Text weight="semibold" size={15} numberOfLines={1}>{name}</Text><Text size={14} tone={came ? CAME : color.danger} numberOfLines={1}>{text}</Text></View></View>
  );
  return (
    <Card style={{ backgroundColor: color.yellow }}>
      <View style={styles.row}><Flame size={60} lit={days > 0} /><View style={{ flex: 1 }}><Text weight="bold" size={32}>{days ? daysText(days) : 'Sin racha'}</Text><Text size={15}>{days ? 'de racha juntos' : 'por ahora'}</Text></View></View>
      <View style={styles.week}>
        {week.map(({ date, mark }) => (
          <View key={date} accessible accessibilityRole="image" accessibilityLabel={markText(date, mark)} style={styles.day}>
            <View style={[styles.dot, mark === 'rest' && { backgroundColor: REST }, mark === 'waiting' && styles.waiting]}>{mark === 'rest' ? <Moon size={22} /> : <Flame size={24} lit={mark === 'both'} core={false} />}</View><Text weight="semibold" size={14} maxFontSizeMultiplier={1.1}>{dayLabel(date, streak.on)}</Text>
          </View>
        ))}
      </View>
      <Text weight="semibold" style={{ marginTop: 12, marginBottom: 10, marginHorizontal: 2 }}>{streakNote(view, streak.best, partner !== null)}</Text>
      {partner ? (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>{who(me.bird.name, plumes[me.bird.color], 'Ya entraste', true)}{who(partner.bird.name, plumes[partner.bird.color], streak.theirs ? 'Ya entró' : 'Falta hoy', streak.theirs, true)}</View>
          {together ? null : streak.nudged ? <Text weight="medium" size={15} style={styles.told}>{`Ya le avisaste a ${partner.bird.name}. Apenas entre, la racha sube.`}</Text> : <Button label={`Avisarle a ${partner.bird.name}`} height={48} busy={form.busy} style={{ marginTop: 10 }} onPress={nudge} />}
          {form.error ? <View style={{ marginTop: 8 }}><ErrorText>{form.error}</ErrorText></View> : null}
          <View style={[styles.row, { marginTop: 12, marginHorizontal: 2 }]}><View style={styles.moons}>{Array.from({ length: RESTS }, (_, i) => <View key={i} style={[styles.moon, i > 0 && { marginLeft: -8 }, { opacity: i < restsLeft ? 1 : 0.3 }]}><Moon size={15} /></View>)}</View><Text size={14} style={{ flex: 1 }}>{restsText(restsLeft)} Si un día no coinciden, se gasta uno y la racha sigue.</Text></View>
        </>
      ) : null}
    </Card>
  );
}

export function NextDecor({ decor }: { decor: Decor }) {
  return (
    <Card style={[styles.row, { paddingVertical: 12, paddingHorizontal: 14, gap: 12 }]}>
      <View style={styles.next}><DecorPicture id={decor.id} width={96} height={64} /></View>
      <View style={{ flex: 1 }}><Text size={15} tone={color.soft}>Lo que sigue</Text><Text weight="bold" size={20}>{DECOR_WORDS[decor.id].name}</Text><View style={styles.rail}><View style={[styles.fill, { width: `${(decor.have / decor.goal) * 100}%` }]} /></View><Text size={15}>{leftText(decor)}</Text></View>
    </Card>
  );
}

export function DecorTile({ decor, share }: { decor: Decor; share: number }) {
  const { show } = useStreak(), { id, won, shown, have, goal } = decor, tag = shown ? { back: '#c5f1e2', tone: CAME, text: 'En el nido' } : won ? { back: color.yellow, tone: color.ink, text: 'Guardado' } : { back: color.blush, tone: color.ink, text: `${have} de ${goal}` };
  const inside = (
    <>
      <View style={[styles.picture, !won && { backgroundColor: '#f3ebef' }]}><View style={!won && { opacity: 0.32 }}><DecorPicture id={id} width={112} height={74} /></View></View>
      <Text weight="semibold" size={17} numberOfLines={1} style={{ marginTop: 8 }}>{DECOR_WORDS[id].name}</Text><Text size={14} tone={color.soft} style={{ flexGrow: 1, textAlign: 'center' }}>{needText(decor)}</Text>
      <View style={[styles.tag, { backgroundColor: tag.back }]}><Text weight="semibold" size={14} tone={tag.tone}>{tag.text}</Text></View>
    </>
  );
  return (
    <View style={{ width: `${100 / share}%`, padding: 5 }}>
      {won ? <Pressable accessibilityRole="button" accessibilityLabel={decorLabel(decor)} accessibilityHint={shown ? 'Tócalo para guardarlo' : 'Tócalo para ponerlo'} aria-pressed={shown} onPress={() => show(id, !shown)} style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.97 }] }]}>{inside}</Pressable> : <View accessible accessibilityLabel={decorLabel(decor)} style={styles.tile}>{inside}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 14, borderRadius: 23, backgroundColor: color.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  week: { flexDirection: 'row', gap: 4, marginTop: 12 },
  day: { flex: 1, alignItems: 'center', gap: 4 },
  dot: { width: '100%', maxWidth: 40, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderWidth: 2, borderColor: 'transparent', backgroundColor: color.white },
  waiting: { borderColor: color.danger, borderStyle: 'dashed' },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingLeft: 4, paddingRight: 10, borderRadius: 20, backgroundColor: color.white },
  told: { marginTop: 10, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#fff3c9' },
  moons: { flexDirection: 'row' },
  moon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: REST },
  next: { width: 104, height: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.blush, overflow: 'hidden' },
  rail: { height: 12, marginVertical: 6, borderRadius: 6, backgroundColor: color.blush, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: color.blue },
  tile: { flex: 1, alignItems: 'center', padding: 6, paddingBottom: 12, borderRadius: 26, backgroundColor: color.white },
  picture: { alignSelf: 'stretch', height: 88, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: color.pink, overflow: 'hidden' },
  tag: { marginTop: 7, paddingVertical: 3, paddingHorizontal: 12, borderRadius: 14 },
});
