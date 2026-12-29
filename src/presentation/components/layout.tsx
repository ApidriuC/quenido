import { useIsFocused, useNavigation, useRoute, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stage } from '../art/stage';
import { useCheer } from '../session/CheerProvider';
import { useSession } from '../session/SessionProvider';
import type { Action } from '../session/useAction';
import { BAR_CURVE, color, NEST_RISE } from '../theme/theme';
import { FormScroll } from './form';
import { LastSeen } from './LastSeen';
import { Enter } from './motion';
import { Button, CLOSE, ErrorText, RoundButton, Text, TopBar } from './ui';
import { useSize } from './useSize';

const CLOSEST = 1.6, COVERED = 320;

type FormScreenProps = { form?: Action; art?: ReactNode; aside?: ReactNode; onBack?: () => void; step?: number; gap?: number; children: ReactNode };

export function FormScreen({ form, art, aside, onBack, step, gap = 14, children }: FormScreenProps) {
  const { top, bottom } = useSafeAreaInsets(), size = useSize(), tablet = size === 'tablet', { height } = useWindowDimensions(), bar = onBack || step ? <TopBar onBack={onBack} step={step} /> : null;
  if (size === 'desk') {
    return (
      <View style={[styles.screen, { flexDirection: 'row' }]}>
        <View style={{ flex: 1 }}><Stage.Provider value={height / CLOSEST}>{art ?? aside}</Stage.Provider></View>
        <FormScroll form={form} style={styles.pane} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={styles.middle}>{bar}<View style={{ gap }}>{children}</View></View>
        </FormScroll>
      </View>
    );
  }
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <FormScroll form={form} contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 24 }} bounces={!art}>
        {art ? <View style={tablet && { height: Math.min(320, height * 0.42) }}><Stage.Provider value={tablet ? 0 : null}>{art}</Stage.Provider><View style={[styles.over, { top: Math.max(top, 20) + 8 }]}>{bar}</View></View> : <View style={[{ paddingTop: Math.max(top, 20) + 8, paddingHorizontal: 16 }, tablet && styles.column]}>{bar}</View>}
        <View style={[styles.body, { gap }, tablet && styles.column]}>{children}</View>
      </FormScroll>
    </KeyboardAvoidingView>
  );
}

// Cuando cambia «lift», la página sube hasta arriba.
export function Page({ art, foot, lift, children }: { art?: ReactNode; foot?: ReactNode; lift?: string; children: ReactNode }) {
  const { refresh } = useSession(), { top } = useSafeAreaInsets(), size = useSize(), desk = size === 'desk', [pulling, setPulling] = useState(false), scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => { if (lift) scroll.current?.scrollTo({ y: 0, animated: true }); }, [lift]);
  const pull = async () => { setPulling(true); await refresh(); setPulling(false); };
  return (
    <View style={styles.screen}>
      <ScrollView ref={scroll} contentContainerStyle={{ flexGrow: 1, paddingBottom: (desk ? 8 : BAR_CURVE + NEST_RISE) + (foot ? 80 : 14) }} refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void pull()} tintColor={color.ink} />}>
        {desk ? null : art}
        <View style={[styles.page, { paddingTop: art && !desk ? 14 : Math.max(top, 20) + 8 }, size === 'tablet' && styles.column, desk && styles.broad]}><LastSeen />{desk ? art : null}{children}</View>
      </ScrollView>
      {foot ? <View pointerEvents="box-none" style={[styles.foot, desk && { bottom: 20 }]}><View style={size !== 'phone' && styles.short}>{foot}</View></View> : null}
    </View>
  );
}

export const Columns = ({ left, right, share = 1 }: { left: ReactNode; right: ReactNode; share?: number }) => (
  <View style={styles.columns}><View style={[styles.side, { flex: share }]}>{left}</View><View style={styles.side}>{right}</View></View>
);

// La hoja termina donde termina la pantalla, así que lo que tapa el teclado es exactamente lo que sube el botón de guardar.
function useKeyboardHeight() {
  const { height } = useWindowDimensions(), [covered, setCovered] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const watcher = Keyboard.addListener('keyboardWillChangeFrame', (event) => { Keyboard.scheduleLayoutAnimation(event); setCovered(Math.max(0, height - event.endCoordinates.screenY)); });
    return () => watcher.remove();
  }, [height]);
  return covered;
}

// En la ventana del computador, Enter guarda y Escape cierra si no hay nada por guardar.
function useKeys(on: boolean, onSave: (() => void) | undefined, onClose: () => void) {
  const latest = useRef({ onSave, onClose });
  useEffect(() => { latest.current = { onSave, onClose }; });
  useEffect(() => {
    if (!on || Platform.OS !== 'web') return;
    const press = ({ key, target, isComposing }: KeyboardEvent) => {
      const { onSave: send, onClose: close } = latest.current;
      if (key === 'Escape' && !send) close();
      if (key === 'Enter' && !isComposing && send && target instanceof HTMLInputElement && target.type !== 'checkbox') send();
    };
    // En captura, porque los campos no dejan pasar la tecla.
    document.addEventListener('keydown', press, true);
    return () => document.removeEventListener('keydown', press, true);
  }, [on]);
}

// Una ventana se esconde cuando la que le abrieron encima ya entró. La que se está cerrando sigue a la vista hasta salir.
function useCovered(focused: boolean) {
  const navigation = useNavigation(), { key } = useRoute(), [covered, setCovered] = useState(false);
  useEffect(() => {
    if (focused || !navigation.getState()?.routes.some((route) => route.key === key)) return;
    const timer = setTimeout(() => setCovered(true), COVERED);
    return () => { clearTimeout(timer); setCovered(false); };
  }, [focused, navigation, key]);
  return covered;
}

type SheetProps = { title: string; form?: Action; save?: string; onSave?: () => void; drop?: string; onDrop?: () => void; full?: boolean; children: ReactNode };

export function Sheet({ title, form, save, onSave, drop, onDrop, full, children }: SheetProps) {
  const router = useRouter(), { top, bottom } = useSafeAreaInsets(), keyboard = useKeyboardHeight(), cheer = useCheer(), [sure, setSure] = useState(false), floating = useSize() !== 'phone', focused = useIsFocused(), covered = useCovered(focused);
  useEffect(() => cheer(''), [cheer]);
  useKeys(floating && focused && !form?.busy, onSave, () => router.back());
  const sheet = (
    <>
      <View style={styles.head}><Text weight="bold" size={25} accessibilityRole="header" style={{ flex: 1 }}>{title}</Text><RoundButton label="Cerrar" d={CLOSE} size={44} onPress={() => router.back()} /></View>
      <FormScroll form={form} style={floating ? styles.fit : { flex: 1 }} contentContainerStyle={[{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: onSave ? 16 : bottom + 20 }, full && { flexGrow: 1 }]}><View style={[{ gap: 14 }, full && { flexGrow: 1 }]}>{children}</View></FormScroll>
      {onSave && save ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: keyboard ? 10 : Math.max(bottom, 16) + 4, gap: 10 }}>
          <ErrorText>{form?.error ?? ''}</ErrorText>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {drop && onDrop ? <Button label={sure ? `Sí, ${drop.toLowerCase()}` : drop} look={sure ? 'danger' : 'warning'} height={54} disabled={form?.busy} onPress={() => (sure ? onDrop() : setSure(true))} /> : null}
            <Button label={save} height={54} busy={form?.busy} onPress={() => { setSure(false); onSave(); }} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </>
  );
  if (!floating) return <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 0 : top, paddingBottom: keyboard }]}>{sheet}</View>;
  return (
    <View style={[styles.veil, covered && { display: 'none' }]}>
      <Pressable aria-hidden focusable={false} onPress={onSave ? undefined : () => router.back()} style={styles.outside} />
      <Enter y={18} style={styles.window}><View role="dialog" aria-modal aria-label={title} style={styles.fit}>{sheet}</View></Enter>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.pink },
  pane: { flexGrow: 0, flexShrink: 0, width: 540 },
  middle: { flexGrow: 1, justifyContent: 'center', gap: 24, paddingVertical: 32, paddingHorizontal: 48 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  page: { flexGrow: 1, paddingHorizontal: 16, gap: 12 },
  broad: { width: '100%', maxWidth: 1160, alignSelf: 'center', paddingHorizontal: 28, gap: 16 },
  short: { width: '100%', maxWidth: 360, alignSelf: 'center' },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  side: { flex: 1, minWidth: 0, gap: 16 },
  veil: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(69, 16, 49, 0.45)' },
  outside: { ...StyleSheet.absoluteFill, cursor: 'auto' },
  window: { width: '100%', maxWidth: 560, maxHeight: '100%', borderRadius: 32, overflow: 'hidden', backgroundColor: color.pink },
  fit: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  over: { position: 'absolute', left: 16, right: 16 },
  foot: { position: 'absolute', left: 16, right: 16, bottom: BAR_CURVE + NEST_RISE + 8 },
  body: { flexGrow: 1, paddingTop: 20, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 18, paddingBottom: 10, paddingLeft: 20, paddingRight: 16 },
});
