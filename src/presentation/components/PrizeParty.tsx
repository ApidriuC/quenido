import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { CHEER_LASTS } from '../art/confetti';
import { DecorPicture } from '../art/decor';
import { prizeWords } from '../copy/streak';
import { useCheerEnd } from '../session/CheerProvider';
import { useSession } from '../session/SessionProvider';
import { useStreak } from '../session/StreakProvider';
import { color } from '../theme/theme';
import { Confetti } from './Confetti';
import { NATIVE, useCurtain, useStill } from './motion';
import { Button, Text } from './ui';
import { useLeave } from './useLeave';

const PAUSE = 700, MOST = 4;

// Espera a que no haya una hoja encima ni otro letrero celebrando.
function useMoment(waiting: boolean, cheerEnd: number) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setOpen(true), Math.max(PAUSE, cheerEnd - Date.now()));
    return () => { clearTimeout(timer); setOpen(false); };
  }, [waiting, cheerEnd]);
  return open && waiting;
}

export function PrizeParty() {
  const { services: { sounds } } = useSession(), router = useRouter(), focused = useIsFocused(), { fresh, decor, celebrate } = useStreak(), still = useStill(), open = useMoment(focused && fresh.length > 0, useCheerEnd());
  const [prizes, setPrizes] = useState(fresh), [time] = useState(() => new Animated.Value(0)), { up, there } = useCurtain(open);
  if (open && prizes !== fresh) setPrizes(fresh);
  useLeave(open, celebrate);
  useEffect(() => {
    if (!open) return;
    sounds.play('party');
    time.setValue(0);
    Animated.timing(time, { toValue: 1, duration: CHEER_LASTS, easing: Easing.linear, useNativeDriver: NATIVE }).start();
  }, [open, time, sounds]);
  if (!there) return null;
  const { title, note } = prizeWords(prizes, decor), alone = prizes.length === 1;
  return (
    <Animated.View style={[styles.veil, { opacity: up }]}>
      <Animated.View role="dialog" aria-modal aria-label={title} style={[styles.card, { transform: [{ scale: up.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20 }} bounces={false}>
          <View style={styles.stage}>{prizes.slice(0, MOST).map(({ id }) => <DecorPicture key={id} id={id} width={alone ? 240 : 124} height={alone ? 164 : 84} />)}</View>
          <Text weight="bold" size={28} accessibilityRole="header" style={styles.title}>{title}</Text><Text size={17} style={styles.note}>{note}</Text>
          <Button label={alone ? 'Verlo en el nido' : 'Verlos en el nido'} height={54} onPress={() => { celebrate(); router.navigate({ pathname: '/nest', params: { at: String(Date.now()) } }); }} />
          <Button label="Seguir" look="ghost" height={48} style={{ marginTop: 8 }} onPress={celebrate} />
        </ScrollView>
        <View pointerEvents="none" aria-hidden style={styles.burst}><Confetti time={time} still={still} /></View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(69, 16, 49, 0.6)' },
  card: { width: '100%', maxWidth: 420, maxHeight: '100%', borderRadius: 32, backgroundColor: color.white },
  stage: { minHeight: 200, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 24, backgroundColor: color.pink },
  title: { marginTop: 16, textAlign: 'center' },
  note: { marginTop: 6, marginBottom: 18, textAlign: 'center' },
  burst: { position: 'absolute', left: '50%', top: 60 },
});
