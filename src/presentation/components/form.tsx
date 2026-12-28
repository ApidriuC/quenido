import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import type { FieldName } from '../../domain/shared/result';
import type { Action, FieldTexts } from '../session/useAction';
import { color } from '../theme/theme';
import { Text } from './ui';

type Box = ComponentRef<typeof View>;
type Moves = { reveal: (node: Box, tries: number) => void; fit: (node: Box) => void };
type Form = { issues: FieldTexts; tries: number; touch: (field: FieldName) => void; moves: Moves };

const HEADROOM = 24;
const STILL: Moves = { reveal: () => undefined, fit: () => undefined };
const Context = createContext<Form>({ issues: {}, tries: 0, touch: () => undefined, moves: STILL });

export function FormFields({ form, moves, children }: { form?: Action; moves?: Moves; children: ReactNode }) {
  const outer = useContext(Context), { issues = outer.issues, tries = outer.tries, touch = outer.touch } = form ?? {}, shift = moves ?? outer.moves;
  const value = useMemo(() => ({ issues, tries, touch, moves: shift }), [issues, tries, touch, shift]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

// Al fallar, sube hasta el primer campo malo: los campos avisan en el orden en que se ven y solo se atiende al primero.
export function FormScroll({ form, children, ...rest }: ScrollViewProps & { form?: Action; children: ReactNode }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null), content = useRef<Box>(null), shown = useRef(0), seen = useRef({ top: 0, height: 0 });
  const place = useCallback((node: Box, move: (y: number, height: number) => number | null) => {
    if (content.current) node.measureLayout(content.current, (_, y, __, height) => { const to = move(y, height); if (to !== null) scroll.current?.scrollTo({ y: Math.max(0, to), animated: true }); }, () => undefined);
  }, []);
  const moves = useMemo<Moves>(() => ({
    reveal: (node, tries) => { if (shown.current !== tries) { shown.current = tries; place(node, (y) => y - HEADROOM); } },
    fit: (node) => place(node, (y, height) => { const { top, height: room } = seen.current, end = y + height + HEADROOM; return end > top + room ? Math.min(y - HEADROOM, end - room) : null; }),
  }), [place]);
  return (
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets scrollEventThrottle={32}
      onLayout={({ nativeEvent }) => { seen.current.height = nativeEvent.layout.height; }} onScroll={({ nativeEvent }) => { seen.current.top = nativeEvent.contentOffset.y; }} {...rest}>
      <View ref={content} collapsable={false} style={{ flexGrow: 1 }}><FormFields form={form} moves={moves}>{children}</FormFields></View>
    </ScrollView>
  );
}

export function useField(name?: FieldName) {
  const { issues, tries, touch, moves } = useContext(Context), box = useRef<Box>(null), issue = name ? issues[name] : undefined, wrong = issue !== undefined;
  useEffect(() => { if (wrong && box.current) moves.reveal(box.current, tries); }, [wrong, tries, moves]);
  return { box, wrong, issue: issue ?? '', touch: () => { if (name) touch(name); }, fit: moves.fit };
}

export const wrongBox = StyleSheet.create({ look: { borderColor: '#d3123f', backgroundColor: '#fff0f3' } }).look;

export const FieldIssue = ({ children }: { children: string }) => (
  children ? <Text weight="semibold" size={15} tone={color.danger} accessibilityLiveRegion="polite" style={{ marginHorizontal: 4, marginTop: 5 }}>{children}</Text> : null
);
