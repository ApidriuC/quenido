import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const GLIDE = { duration: 400, easing: Easing.out(Easing.cubic) }, SHIFT = 18;
export const NATIVE = Platform.OS !== 'web';

let known = false;

// Dice si la persona pidió menos movimiento en los ajustes del celular.
export function useStill() {
  const [still, setStill] = useState(known);
  useEffect(() => {
    let live = true;
    const learn = (on: boolean) => { known = on; if (live) setStill(on); };
    void AccessibilityInfo.isReduceMotionEnabled().then(learn);
    const watcher = AccessibilityInfo.addEventListener('reduceMotionChanged', learn);
    return () => { live = false; watcher.remove(); };
  }, []);
  return still;
}

// La pantalla que sale se apaga antes de que la nueva termine de entrar, para que no se lean encimadas.
export const tabMotion = (still: boolean) => ({
  transitionSpec: { animation: 'timing' as const, config: GLIDE },
  sceneStyleInterpolator: ({ current: { progress } }: { current: { progress: Animated.Value } }) => ({
    sceneStyle: {
      opacity: progress.interpolate({ inputRange: [-1, -0.7, 0, 0.7, 1], outputRange: [0, 0, 1, 0, 0] }),
      transform: [{ translateX: still ? 0 : progress.interpolate({ inputRange: [-1, 1], outputRange: [-SHIFT * 1.5, SHIFT * 1.5] }) }],
    },
  }),
});

export function useGlide(target: number) {
  const still = useStill(), [place] = useState(() => new Animated.Value(target)), shown = useRef(target);
  useEffect(() => {
    if (shown.current === target) return;
    shown.current = target;
    Animated.timing(place, { ...GLIDE, duration: still ? 0 : GLIDE.duration, toValue: target, useNativeDriver: NATIVE }).start();
  }, [target, still, place]);
  return place;
}

// «there» sigue en verdadero mientras lo que se cierra termina de salir, y «rest» cuando ya terminó de abrir.
export function useCurtain(open: boolean, native = NATIVE) {
  const still = useStill(), [up] = useState(() => new Animated.Value(open ? 1 : 0)), [there, setThere] = useState(open), [rest, setRest] = useState(open);
  if (open && !there) setThere(true);
  if (!open && rest) setRest(false);
  useEffect(() => {
    const move = Animated.timing(up, { ...GLIDE, toValue: open ? 1 : 0, duration: still ? 0 : open ? 320 : 200, useNativeDriver: native });
    move.start(({ finished }) => { if (!finished) return; if (open) setRest(true); else setThere(false); });
    return () => move.stop();
  }, [open, still, up, native]);
  return { up, there, rest };
}

export function useLoop(duration: number, stopped = false) {
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (stopped) return;
    const run = Animated.loop(Animated.timing(time, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: NATIVE }));
    run.start();
    return () => { run.stop(); time.setValue(0); };
  }, [duration, stopped, time]);
  return time;
}

const TIMES = Array.from({ length: 61 }, (_, i) => i / 60), FIRST = 450, WINK_EVERY = 3400, WINK_LASTS = 150;
export const along = (time: Animated.Value, pose: (at: number) => number) => time.interpolate({ inputRange: TIMES, outputRange: TIMES.map(pose) });
export const alongTurn = (time: Animated.Value, pose: (at: number) => number) => time.interpolate({ inputRange: TIMES, outputRange: TIMES.map((at) => `${pose(at).toFixed(2)}deg`) });

// Un movimiento corto que se repite después de una pausa. Durante la pausa no se dibuja nada.
export function useGesture(lasts: number, pause: number, on: boolean, native = NATIVE) {
  const still = useStill(), [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on || still) return;
    const run = Animated.loop(Animated.sequence([Animated.timing(time, { toValue: 1, duration: lasts, easing: Easing.linear, useNativeDriver: native }), Animated.delay(pause)])), timer = setTimeout(() => run.start(), FIRST);
    return () => { clearTimeout(timer); run.stop(); time.setValue(0); };
  }, [lasts, pause, on, still, native, time]);
  return time;
}

// Dice a quién le toca parpadear en este momento, o -1 si a nadie.
export function useBlinks(on: boolean, count = 1) {
  const still = useStill(), [who, setWho] = useState(-1);
  useEffect(() => {
    if (!on || still || !count) return;
    let turn = 0, open: ReturnType<typeof setTimeout> | undefined;
    const run = setInterval(() => { setWho(turn++ % count); open = setTimeout(() => setWho(-1), WINK_LASTS); }, WINK_EVERY / Math.min(count, 3));
    return () => { clearInterval(run); clearTimeout(open); setWho(-1); };
  }, [on, still, count]);
  return who;
}

type ThumbProps = { place: Animated.Value; index: number; count: number; gap?: number; box: ViewStyle; style: ViewStyle };
export function Thumb({ place, index, count, gap = 0, box, style }: ThumbProps) {
  const [width, setWidth] = useState(0), share = 100 / count;
  const spot = width ? { transform: [{ translateX: place.interpolate({ inputRange: [0, count], outputRange: [0, width] }) }] } : { marginLeft: `${share * index}%` as const };
  return (
    <View pointerEvents="none" aria-hidden onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)} style={[styles.rail, box]}>
      <Animated.View style={[{ width: `${share}%`, height: '100%', paddingRight: gap }, spot]}><View style={[{ flex: 1 }, style]} /></Animated.View>
    </View>
  );
}

type EnterProps = { x?: number; y?: number; zoom?: number; delay?: number; lasts?: number; still?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode };
export function Enter({ x = 0, y = 0, zoom = 1, delay = 0, lasts = GLIDE.duration, still = false, style, children }: EnterProps) {
  const calm = useStill() || still, [shown] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { Animated.timing(shown, { ...GLIDE, duration: lasts, delay, toValue: 1, useNativeDriver: NATIVE }).start(); }, [shown, lasts, delay]);
  const from = (start: number, end = 0) => shown.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  return <Animated.View style={[style, { opacity: shown, transform: [{ translateX: from(x) }, { translateY: from(y) }, { scale: from(zoom, 1) }] }]}>{children}</Animated.View>;
}

// Al cambiar «at», lo nuevo entra desde el lado hacia el que se avanzó. La primera vez aparece quieto.
export function Slide({ at, style, children }: { at: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [last, setLast] = useState({ at, side: 0 });
  if (last.at !== at) setLast({ at, side: Math.sign(at - last.at) });
  return <Enter key={at} x={last.side * SHIFT} still={!last.side} style={style}>{children}</Enter>;
}

// Da un brinquito cada vez que cambia «at».
export function Pop({ at, children }: { at: string; children: ReactNode }) {
  const still = useStill(), [size] = useState(() => new Animated.Value(1)), last = useRef(at);
  useEffect(() => {
    if (last.current === at) return;
    last.current = at;
    if (still) return;
    size.setValue(0.86);
    Animated.spring(size, { toValue: 1, friction: 4, tension: 140, useNativeDriver: NATIVE }).start();
  }, [at, still, size]);
  return <Animated.View style={{ transform: [{ scale: size }] }}>{children}</Animated.View>;
}

// Se despliega empujando lo de abajo. Ya abierto no recorta, para que quepa lo que se asoma por fuera.
export function Unfold({ open, gap = 0, onOpen, children }: { open: boolean; gap?: number; onOpen?: () => void; children: ReactNode }) {
  const { up, there, rest } = useCurtain(open, false), [tall, setTall] = useState(0);
  useEffect(() => { if (rest) onOpen?.(); }, [rest, onOpen]);
  if (!there) return null;
  const grow = (from: number, to: number) => up.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <Animated.View style={rest ? null : { overflow: 'hidden', opacity: up, height: grow(0, tall), marginBottom: grow(-gap, 0) }}>
      <View onLayout={({ nativeEvent: { layout } }) => setTall(layout.height)} style={rest ? null : styles.folded}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ rail: { position: 'absolute' }, folded: { position: 'absolute', left: 0, right: 0 } });
