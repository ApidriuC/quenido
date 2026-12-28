import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCheer } from '../session/CheerProvider';
import { useSession } from '../session/SessionProvider';
import type { Action } from '../session/useAction';
import { BAR_CURVE, color } from '../theme/theme';
import { FormScroll } from './form';
import { Button, CLOSE, ErrorText, RoundButton, Text, TopBar } from './ui';

type FormScreenProps = { form?: Action; art?: ReactNode; onBack?: () => void; step?: number; gap?: number; children: ReactNode };

export function FormScreen({ form, art, onBack, step, gap = 14, children }: FormScreenProps) {
  const { top, bottom } = useSafeAreaInsets(), bar = onBack || step ? <TopBar onBack={onBack} step={step} /> : null;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <FormScroll form={form} contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 24 }} bounces={!art}>
        {art ? <View>{art}<View style={[styles.over, { top: Math.max(top, 20) + 8 }]}>{bar}</View></View> : <View style={{ paddingTop: Math.max(top, 20) + 8, paddingHorizontal: 16 }}>{bar}</View>}
        <View style={[styles.body, { gap }]}>{children}</View>
      </FormScroll>
    </KeyboardAvoidingView>
  );
}

export function Page({ art, foot, children }: { art?: ReactNode; foot?: ReactNode; children: ReactNode }) {
  const { refresh } = useSession(), { top } = useSafeAreaInsets(), [pulling, setPulling] = useState(false);
  const pull = async () => { setPulling(true); await refresh(); setPulling(false); };
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: BAR_CURVE + (foot ? 86 : 20) }} refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void pull()} tintColor={color.ink} />}>
        {art}<View style={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: art ? 14 : Math.max(top, 20) + 8, gap: 12 }}>{children}</View>
      </ScrollView>
      {foot ? <View style={styles.foot}>{foot}</View> : null}
    </View>
  );
}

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

type SheetProps = { title: string; form?: Action; save?: string; onSave?: () => void; drop?: string; onDrop?: () => void; children: ReactNode };

export function Sheet({ title, form, save, onSave, drop, onDrop, children }: SheetProps) {
  const router = useRouter(), { top, bottom } = useSafeAreaInsets(), keyboard = useKeyboardHeight(), cheer = useCheer(), [sure, setSure] = useState(false);
  useEffect(() => cheer(''), [cheer]);
  return (
    <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 0 : top, paddingBottom: keyboard }]}>
      <View style={styles.head}><Text weight="bold" size={25} accessibilityRole="header" style={{ flex: 1 }}>{title}</Text><RoundButton label="Cerrar" d={CLOSE} size={44} onPress={() => router.back()} /></View>
      <FormScroll form={form} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: onSave ? 16 : bottom + 20 }}><View style={{ gap: 14 }}>{children}</View></FormScroll>
      {onSave && save ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: keyboard ? 10 : Math.max(bottom, 16) + 4, gap: 10 }}>
          <ErrorText>{form?.error ?? ''}</ErrorText>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {drop && onDrop ? <Button label={sure ? `Sí, ${drop.toLowerCase()}` : drop} look={sure ? 'danger' : 'warning'} height={54} disabled={form?.busy} onPress={() => (sure ? onDrop() : setSure(true))} /> : null}
            <Button label={save} height={54} busy={form?.busy} onPress={() => { setSure(false); onSave(); }} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.pink },
  over: { position: 'absolute', left: 16, right: 16 },
  foot: { position: 'absolute', left: 16, right: 16, bottom: BAR_CURVE + 14 },
  body: { flexGrow: 1, paddingTop: 20, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 18, paddingBottom: 10, paddingLeft: 20, paddingRight: 16 },
});
