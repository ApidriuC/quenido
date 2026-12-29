import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthName, shiftMonth } from '../../domain/calendar/dates';
import { monthOf } from '../../domain/money/overview';
import { hasFund } from '../../domain/money/split';
import { monthTale, type Tale } from '../../domain/money/tale';
import { Change, Cover, CoverBack, Eggs, PapersBack, Piles, type Room, type StoryProps } from '../components/TaleStories';
import { Enter, NATIVE, useGlide, useStill } from '../components/motion';
import { Button, CLOSE, RoundButton } from '../components/ui';
import { useSize } from '../components/useSize';
import { useArchive } from '../session/ArchiveProvider';
import { useHome } from '../session/SessionProvider';
import { useMoney } from '../session/useMoney';
import { color } from '../theme/theme';

type Story = { id: string; sky: string; dark?: boolean; back?: (props: StoryProps) => ReactNode; body: (props: StoryProps) => ReactNode };
const COVER: Story = { id: 'cover', sky: color.sky, back: CoverBack, body: Cover }, PILES: Story = { id: 'piles', sky: '#c5f1e2', body: Piles };
const CHANGE: Story = { id: 'change', sky: color.blue, dark: true, body: Change }, EGGS: Story = { id: 'eggs', sky: color.yellow, back: PapersBack, body: Eggs };

const LEAVES = 200, FADES = 450, DRIFT = 44, WINDOW = { width: 420, height: 820 };

// Sin esto, el navegador toma el dedo que va de lado como «volver» y cierra el resumen.
const OWN_SWIPE = { touchAction: 'pan-y' } as ViewStyle;

function Leaving({ side, gone, children }: { side: number; gone: boolean; children: ReactNode }) {
  const still = useStill(), [shown] = useState(() => new Animated.Value(1)), [over, setOver] = useState(false);
  useEffect(() => {
    if (!gone) return;
    Animated.timing(shown, { toValue: 0, duration: still ? 0 : LEAVES, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(({ finished }) => { if (finished) setOver(true); });
    return () => shown.stopAnimation();
  }, [gone, shown, still]);
  if (over) return null;
  return <Animated.View aria-hidden={gone} pointerEvents={gone ? 'none' : 'box-none'} style={[StyleSheet.absoluteFill, { opacity: shown, transform: [{ translateX: shown.interpolate({ inputRange: [0, 1], outputRange: [-side * DRIFT, 0] }) }] }]}>{children}</Animated.View>;
}

function Dash({ on, dark }: { on: boolean; dark: boolean }) {
  const place = useGlide(on ? 1 : 0), [width, setWidth] = useState(0);
  return (
    <View onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)} style={[styles.dash, { backgroundColor: dark ? 'rgba(255, 255, 255, 0.35)' : 'rgba(69, 16, 49, 0.22)' }]}>
      <Animated.View style={{ flex: 1, borderRadius: 3, backgroundColor: dark ? color.white : color.ink, opacity: width ? 1 : 0, transform: [{ translateX: place.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }] }} />
    </View>
  );
}

function useArrows(go: (by: number) => void, close: () => void) {
  const latest = useRef({ go, close });
  useEffect(() => { latest.current = { go, close }; });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const press = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') latest.current.close();
      if (key === 'ArrowRight' || key === 'ArrowLeft') latest.current.go(key === 'ArrowRight' ? 1 : -1);
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, []);
}

type PlayerProps = { stories: Story[]; dashes: number; room: Room; onClose: () => void } & Omit<StoryProps, 'side' | 'room'>;
function Player({ stories, dashes, room, onClose, ...rest }: PlayerProps) {
  const [{ now, before, side, turn }, setPlace] = useState<{ now: Story; before: Story | null; side: number; turn: number }>({ now: stories[0]!, before: null, side: 0, turn: 0 });
  const at = Math.max(0, stories.findIndex(({ id }) => id === now.id)), last = at === stories.length - 1, dark = Boolean(now.dark);
  const go = useCallback((by: number) => { const next = stories[at + by]; if (next) setPlace({ now: next, before: now, side: by, turn: turn + 1 }); }, [stories, at, now, turn]);
  useArrows(go, onClose);
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5,
    onPanResponderRelease: (_, { dx }) => { if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); },
  }), [go]);
  const layers = [...(before ? [{ story: before, key: turn - 1 }] : []), { story: now, key: turn }];
  return (
    <View {...swipe.panHandlers} style={[styles.player, OWN_SWIPE, { backgroundColor: (before ?? now).sky }]}>
      {layers.map(({ story: { sky, back: Back }, key }) => <Enter key={key} lasts={FADES} still={!before} style={[StyleSheet.absoluteFill, { backgroundColor: sky }]}>{Back ? <Back {...rest} side={side} room={room} /> : null}</Enter>)}
      {layers.map(({ story: { body: Body }, key }) => <Leaving key={key} side={side} gone={key !== turn}><View style={{ flex: 1, paddingTop: room.top, paddingBottom: room.bottom }}><Body {...rest} side={side} room={room} /></View></Leaving>)}
      <Pressable aria-hidden focusable={false} onPress={() => go(-1)} style={[styles.touch, OWN_SWIPE, { left: 0, width: '32%', top: room.top, bottom: room.bottom }]} />
      <Pressable aria-hidden focusable={false} onPress={() => go(1)} style={[styles.touch, OWN_SWIPE, { right: 0, width: '68%', top: room.top, bottom: room.bottom }]} />
      <View aria-hidden style={[styles.dashes, { top: room.top - 60 }]}>{Array.from({ length: dashes }, (_, i) => <Dash key={i} on={i <= at} dark={dark} />)}</View>
      <View style={[styles.close, { top: room.top - 46 }]}><RoundButton label="Cerrar el resumen" d={CLOSE} size={44} onPress={onClose} /></View>
      <View style={[styles.buttons, { bottom: room.bottom - 72 }]}>
        {at ? <Enter x={-20}><Button label="Atrás" look="white" onPress={() => go(-1)} /></Enter> : null}
        <Button label={last ? 'Listo' : 'Siguiente'} look={dark ? 'yellow' : 'primary'} onPress={last ? onClose : () => go(1)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

export function TaleScreen() {
  const router = useRouter(), { money, nest, ledger, date } = useMoney(), { goals } = useHome(), { months, keep } = useArchive(), { width, height } = useWindowDimensions(), { top, bottom } = useSafeAreaInsets(), phone = useSize() === 'phone';
  const now = monthOf(date), { year, month } = shiftMonth(now.year, now.month, -1), key = `${year}-${month}`, [asking, setAsking] = useState(true);
  useEffect(() => {
    let live = true;
    void money.history(year, month).then((found) => { if (found.ok) keep(key, found.value); if (live) setAsking(false); });
    return () => { live = false; };
  }, [money, keep, key, year, month]);
  // Lo del mes pasado ya está a la mano: se muestra de una, y la comparación se suma cuando llega.
  const kept = months[key], tale = useMemo((): Tale | null => monthTale(kept ?? ledger.movements, year, month), [kept, ledger.movements, year, month]);
  const stories = useMemo(() => (tale ? [COVER, ...(tale.spent ? [PILES] : []), ...(tale.before ? [CHANGE] : []), ...(tale.saved || goals.length ? [EGGS] : [])] : []), [tale, goals.length]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/money'));
  if (!tale) return <Redirect href="/money" />;
  const box = phone ? { width, height } : { width: WINDOW.width, height: Math.min(WINDOW.height, height - 48) }, room = { ...box, top: (phone ? Math.max(top, 14) : 14) + 62, bottom: (phone ? Math.max(bottom, 16) : 16) + 80 };
  const left = hasFund(nest.plan) || ledger.start.shared ? ledger.start.shared : null;
  const player = <Player tale={tale} nest={nest} goals={goals} put={ledger.put} left={left} stories={stories} dashes={stories.length + (asking && !tale.before ? 1 : 0)} room={room} onClose={close} />, title = `Resumen de ${monthName(month)}`;
  if (phone) return <Enter y={60} lasts={FADES} style={{ flex: 1 }}><View role="dialog" aria-modal aria-label={title} style={{ flex: 1 }}>{player}</View></Enter>;
  return (
    <View style={styles.veil}>
      <Pressable aria-hidden focusable={false} onPress={close} style={StyleSheet.absoluteFill} />
      <Enter y={18} style={[styles.window, box]}><View role="dialog" aria-modal aria-label={title} style={{ flex: 1 }}>{player}</View></Enter>
    </View>
  );
}

const styles = StyleSheet.create({
  player: { flex: 1, overflow: 'hidden' },
  touch: { position: 'absolute' },
  dashes: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 6 },
  dash: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  close: { position: 'absolute', right: 14 },
  buttons: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 10 },
  veil: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(69, 16, 49, 0.45)' },
  window: { borderRadius: 32, overflow: 'hidden' },
});
