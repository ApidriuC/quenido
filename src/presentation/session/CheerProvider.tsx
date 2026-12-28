import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NATIVE, useStill } from '../components/motion';
import { Overlay } from '../components/Overlay';
import { Text } from '../components/ui';
import { color } from '../theme/theme';

const LASTS = 2200, LEAVES = 900;
const BITS = [color.yellow, color.blue, color.heart, color.mint, '#ff8a75'];
const SPOTS: [number, number, number][] = [[10, 90, 20], [24, 44, -30], [39, 104, 45], [55, 32, 10], [69, 90, -20], [85, 54, 60], [15, 176, -50], [83, 168, 25], [31, 10, 15], [74, 8, -40]];

const Context = createContext<{ text: string; cheer: (text: string) => void }>({ text: '', cheer: () => undefined });

export const useCheer = () => useContext(Context).cheer;

export function CheerProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState(''), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cheer = useCallback((next: string) => { clearTimeout(timer.current); setText(next); timer.current = setTimeout(() => setText(''), LASTS); }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const value = useMemo(() => ({ text, cheer }), [text, cheer]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function Cheer() {
  const { text } = useContext(Context), { top } = useSafeAreaInsets(), still = useStill(), [shown, setShown] = useState('');
  const [rise] = useState(() => new Animated.Value(0)), [leave] = useState(() => new Animated.Value(0));
  if (text && text !== shown) setShown(text);
  useEffect(() => {
    if (text) { leave.setValue(0); rise.setValue(0); Animated.spring(rise, { toValue: 1, friction: 6, useNativeDriver: NATIVE }).start(); }
    else Animated.timing(leave, { toValue: 1, duration: LEAVES, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }).start(({ finished }) => { if (finished) setShown(''); });
  }, [text, rise, leave]);
  if (!shown) return null;
  const go = (from: number, to: number) => leave.interpolate({ inputRange: [0, 1], outputRange: [from, still ? from : to] });
  const fade = (starts: number) => leave.interpolate({ inputRange: [0, starts, 1], outputRange: [1, 1, 0] });
  return (
    <Overlay><Animated.View pointerEvents="none" style={[styles.box, { top, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : -24, 0] }) }] }]}>
      {SPOTS.map(([x, y, turn], i) => (
        <Animated.View key={x} style={{ position: 'absolute', left: `${x}%`, top: y, width: i % 2 ? 10 : 14, height: i % 3 ? 10 : 18, borderRadius: i % 3 ? 7 : 4, backgroundColor: BITS[i % BITS.length], opacity: fade(0.05 + (i % 4) * 0.12), transform: [{ translateY: go(0, 60 + (i % 4) * 28) }, { rotate: leave.interpolate({ inputRange: [0, 1], outputRange: [`${turn}deg`, `${still ? turn : turn + (i % 2 ? 110 : -110)}deg`] }) }] }} />
      ))}
      <Animated.View style={[styles.sign, { opacity: fade(0.05), transform: [{ translateY: go(0, -14) }] }]} accessibilityLiveRegion="polite" accessibilityRole="alert"><Text weight="bold" size={18} tone={color.white} style={{ textAlign: 'center' }}>{shown}</Text></Animated.View>
    </Animated.View></Overlay>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0, height: 210 },
  sign: { position: 'absolute', left: 24, right: 24, top: 118, padding: 16, borderRadius: 26, backgroundColor: color.ink },
});
