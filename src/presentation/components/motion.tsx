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

// «there» sigue en verdadero mientras lo que se cierra termina de salir.
export function useCurtain(open: boolean) {
  const still = useStill(), [up] = useState(() => new Animated.Value(0)), [there, setThere] = useState(false);
  if (open && !there) setThere(true);
  useEffect(() => {
    const move = Animated.timing(up, { ...GLIDE, toValue: open ? 1 : 0, duration: still ? 0 : open ? 320 : 200, useNativeDriver: NATIVE });
    move.start(({ finished }) => { if (finished && !open) setThere(false); });
    return () => move.stop();
  }, [open, still, up]);
  return { up, there };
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

const styles = StyleSheet.create({ rail: { position: 'absolute' } });
