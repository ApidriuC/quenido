import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SoundName } from '../../application/ports';
import { CHEER_LASTS } from '../art/confetti';
import { Confetti, follow, SIGN } from '../components/Confetti';
import { NATIVE, useStill } from '../components/motion';
import { Overlay } from '../components/Overlay';
import { Text } from '../components/ui';
import { color } from '../theme/theme';
import { useSession } from './SessionProvider';

const HIDES = 180, FALLS = 380;

type Party = { text: string; turn: number; at: number };
const Context = createContext<{ party: Party; cheer: (text: string, sound?: SoundName) => void }>({ party: { text: '', turn: 0, at: 0 }, cheer: () => undefined });

export const useCheer = () => useContext(Context).cheer;
export const useCheerEnd = () => { const { text, at } = useContext(Context).party; return text ? at + CHEER_LASTS : 0; };

export function CheerProvider({ children }: { children: ReactNode }) {
  const { services: { sounds } } = useSession(), [party, setParty] = useState<Party>({ text: '', turn: 0, at: 0 });
  const cheer = useCallback((text: string, sound?: SoundName) => {
    if (sound) sounds.play(sound);
    setParty((old) => (text || old.text ? { text, turn: old.turn + 1, at: Date.now() } : old));
  }, [sounds]);
  const value = useMemo(() => ({ party, cheer }), [party, cheer]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function Cheer() {
  const { party } = useContext(Context), { text, turn } = party, { top } = useSafeAreaInsets(), still = useStill(), side = Math.max(0, (useWindowDimensions().width - 520) / 2), [shown, setShown] = useState(party), [ended, setEnded] = useState(0);
  const [time] = useState(() => new Animated.Value(0)), [veil] = useState(() => new Animated.Value(1));
  if (text && turn !== shown.turn) setShown(party);
  useEffect(() => {
    const end = ({ finished }: { finished: boolean }) => { if (finished) setEnded(turn); };
    if (!text) { Animated.timing(veil, { toValue: 0, duration: HIDES, useNativeDriver: NATIVE }).start(end); return; }
    veil.setValue(1);
    time.setValue(0);
    Animated.timing(time, { toValue: 1, duration: CHEER_LASTS, easing: Easing.linear, useNativeDriver: NATIVE }).start(end);
  }, [text, turn, time, veil]);
  if (ended >= shown.turn) return null;
  const along = <T extends number | string>(values: T[]) => follow(time, values);
  return (
    <Overlay>
      <Animated.View pointerEvents="none" style={[styles.sky, { height: top + FALLS, opacity: veil }]}>
        <View style={[styles.source, { top: top + 136 }]} aria-hidden><Confetti time={time} still={still} /></View>
        <Animated.View style={[styles.sign, { top: top + 118, left: side + 24, right: side + 24, opacity: along(SIGN.map((pose) => pose.glow)), transform: still ? [] : [{ translateY: along(SIGN.map((pose) => pose.drop)) }, { scale: along(SIGN.map((pose) => pose.size)) }] }]} accessibilityLiveRegion="polite" accessibilityRole="alert"><Text weight="bold" size={18} tone={color.white} style={{ textAlign: 'center' }}>{shown.text}</Text></Animated.View>
      </Animated.View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  sky: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  source: { position: 'absolute', left: '50%' },
  sign: { position: 'absolute', padding: 16, borderRadius: 26, backgroundColor: color.ink },
});
