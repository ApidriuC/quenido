import type { Tabs } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EggNest } from '../art/EggNest';
import { newNotes, SECTIONS, sectionLabel } from '../copy/sections';
import { useNest } from '../session/SessionProvider';
import { useCounts } from '../session/useCounts';
import { BAR_CURVE, color, depth, NEST_RISE, plumes } from '../theme/theme';
import { Thumb, useCurtain, useGlide } from './motion';
import { NestMenu } from './NestMenu';
import { CLOSE, Glyph, Text } from './ui';
import { useLeave } from './useLeave';

export type TabProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const NEAR = ['home', 'money', 'market', 'chores'], MIDDLE = NEAR.length / 2, SLOTS = NEAR.length + 1, TALL = 58, HEAD = 8, ROOM = NEST_RISE + 4, MOST = 99;
export const Count = ({ count }: { count: number }) => <View aria-hidden style={styles.count}><Text weight="bold" size={12} tone={color.white} maxFontSizeMultiplier={1}>{count > MOST ? `${MOST}+` : count}</Text></View>;

export function TabBar({ state, navigateToTab }: TabProps) {
  const { bottom } = useSafeAreaInsets(), { width } = useWindowDimensions(), { me, partner } = useNest(), counts = useCounts();
  const [menu, setMenu] = useState({ open: false, at: state.index }), [shut] = useState(() => () => setMenu((old) => ({ ...old, open: false })));
  // Si se cambia de sección por fuera del menú, por ejemplo al tocar un aviso, el menú no se queda encima.
  if (menu.at !== state.index) setMenu({ open: false, at: state.index });
  const { open } = menu, { up, there } = useCurtain(open), here = state.routes[state.index]!.name, slot = NEAR.indexOf(here), far = slot < 0, place = useGlide(far ? MIDDLE : slot < MIDDLE ? slot : slot + 1);
  const tight = width < 360, gap = tight ? 0 : 4, side = Math.max(tight ? 4 : 10, (width - 640) / 2), low = Math.max(bottom - 8, 12), size = tight ? 64 : 72, unread = !open && counts.notes ? counts.notes : 0;
  const visit = (name: string) => { const route = state.routes.find((one) => one.name === name); if (route && name !== here) navigateToTab(route.key); shut(); };
  useLeave(open, shut);

  const tab = (name: string) => {
    const on = here === name, tone = on ? color.ink : color.soft, count = counts[name] ?? 0;
    return (
      <Pressable key={name} accessibilityRole="tab" accessibilityLabel={sectionLabel(name, count)} aria-selected={on} onPress={() => visit(name)} style={styles.tab}>
        <View><Glyph d={SECTIONS[name]!.d} stroke={tone} />{count ? <View style={styles.corner}><Count count={count} /></View> : null}</View>
        <Text weight="semibold" size={tight ? 12 : 13} tone={tone} numberOfLines={1} maxFontSizeMultiplier={1.1}>{SECTIONS[name]!.label}</Text>
      </Pressable>
    );
  };
  const swap = (from: number, to: number, turn: string) => ({ opacity: up.interpolate({ inputRange: [0, 1], outputRange: [from, to] }), transform: [{ rotate: up.interpolate({ inputRange: [0, 1], outputRange: from ? ['0deg', turn] : [turn, '0deg'] }) }, { scale: up.interpolate({ inputRange: [0, 1], outputRange: from ? [1, 0.5] : [0.5, 1] }) }] });
  return (
    <>
      {there ? <NestMenu up={up} here={here} floor={HEAD + TALL + low - BAR_CURVE} onVisit={visit} onClose={shut} /> : null}
      <View pointerEvents="box-none" style={styles.stand}>
        <View aria-hidden style={[styles.halo, { width: size, height: size, marginLeft: -size / 2, borderRadius: size / 2 }]} />
        <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: low, paddingHorizontal: side, gap }]}>
          <Thumb place={place} index={far ? MIDDLE : slot < MIDDLE ? slot : slot + 1} count={SLOTS} gap={gap} box={{ ...styles.rail, left: side, right: side - gap }} style={styles.thumb} />
          {NEAR.slice(0, MIDDLE).map(tab)}
          <View style={styles.tab} />
          {NEAR.slice(MIDDLE).map(tab)}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Cerrar el menú' : `Ver todas las secciones${unread ? `, noticas: ${newNotes(unread)}` : ''}`} aria-expanded={open} onPress={() => setMenu({ open: !open, at: state.index })} style={[styles.middle, { width: size, marginLeft: -size / 2, bottom: low }]}>
          {({ pressed }) => (
            <>
              <View style={[styles.nest, { height: size, borderRadius: size / 2 }, pressed && { transform: [{ scale: 0.94 }] }]}>
                <Animated.View style={swap(1, 0, '40deg')}><EggNest mine={plumes[me.bird.color]} theirs={plumes[partner?.bird.color ?? 'gris']} width={size * 0.7} /></Animated.View>
                <Animated.View style={[styles.cross, swap(0, 1, '-90deg')]}><Glyph d={CLOSE} size={30} width={2.8} /></Animated.View>
              </View>
              {unread ? <View aria-hidden style={styles.dot} /> : null}
              <Text weight="semibold" size={tight ? 12 : 13} tone={open || far ? color.ink : color.soft} numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.name}>{open ? 'Cerrar' : far ? SECTIONS[here]?.label : 'Todo'}</Text>
            </>
          )}
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  stand: { marginTop: -BAR_CURVE - ROOM, paddingTop: ROOM },
  bar: { flexDirection: 'row', paddingTop: HEAD, borderTopLeftRadius: BAR_CURVE, borderTopRightRadius: BAR_CURVE, backgroundColor: color.white, boxShadow: depth.bar },
  halo: { position: 'absolute', left: '50%', top: ROOM - NEST_RISE, backgroundColor: color.white, boxShadow: depth.bar },
  rail: { top: HEAD, height: TALL },
  thumb: { borderRadius: 22, backgroundColor: color.yellow },
  corner: { position: 'absolute', left: 14, top: -8 },
  count: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: color.heart },
  tab: { flex: 1, height: TALL, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 2 },
  middle: { position: 'absolute', left: '50%', top: ROOM - NEST_RISE, justifyContent: 'space-between', alignItems: 'center' },
  nest: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: color.white, backgroundColor: color.yellow },
  cross: { position: 'absolute' },
  dot: { position: 'absolute', right: 1, top: 4, width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: color.white, backgroundColor: color.heart },
  name: { marginBottom: 8 },
});
