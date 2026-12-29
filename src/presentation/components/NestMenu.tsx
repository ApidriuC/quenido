import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { missingThings } from '../../domain/market/market';
import { notesOf } from '../../domain/notes/notes';
import { BirdIcon } from '../art/Bird';
import { glances, SECTIONS } from '../copy/sections';
import { useChores } from '../session/ChoresProvider';
import { useMarket } from '../session/MarketProvider';
import { useHome } from '../session/SessionProvider';
import { useStreak } from '../session/StreakProvider';
import { useUnread } from '../session/UnreadProvider';
import { useDates } from '../session/useDates';
import { useMoney } from '../session/useMoney';
import { BAR_CURVE, color, NEST_RISE, plumes } from '../theme/theme';
import { Badge } from './icons';
import { Enter } from './motion';
import { Glyph, Text } from './ui';

const ROW = 3, GAP = 8, NEXT = 'M9 5l7 7-7 7';

function useGlances() {
  const { date, view } = useMoney(), { coming } = useDates(), { goals, notes, nest: { partner } } = useHome(), { streak, view: { days } } = useStreak(), { things } = useMarket(), { chores, turns } = useChores(), { count } = useUnread();
  return glances({ bill: view.pending[0]?.daysLeft ?? null, things: things.length, missing: missingThings(things).length, chores: chores.length, turns, plan: coming.find(({ kind }) => kind === 'plan')?.daysLeft ?? null, eggs: goals.length, unread: count, today: notesOf(notes, date).length, streak: partner && days, decor: streak.prizes.length });
}

const Pop = ({ turn, share = 1, children }: { turn: number; share?: number; children: ReactNode }) => <Enter y={14} zoom={0.86} delay={30 + turn * 28} lasts={300} style={{ flexGrow: share, flexShrink: 1, flexBasis: (share - 1) * GAP }}>{children}</Enter>;

type Props = { up: Animated.Value; here: string; floor: number; onVisit: (name: string) => void; onClose: () => void };
export function NestMenu({ up, here, floor, onVisit, onClose }: Props) {
  const router = useRouter(), { top } = useSafeAreaInsets(), { height } = useWindowDimensions(), { me } = useHome().nest, glance = useGlances(), plume = plumes[me.bird.color], names = Object.keys(SECTIONS), rows = Math.ceil(names.length / ROW), rest = rows * ROW - names.length;
  const photo = <View style={[styles.photo, { backgroundColor: plume.belly }]}><View style={styles.bird}><BirdIcon plume={plume} size={62} /></View></View>, open = () => { onClose(); router.push('/profile'); };
  // El perfil llena lo que sobra en la última fila: si es un solo cuadro, se ve como los demás. Si no sobra nada, va en su propia fila.
  const profile = rest === 1 ? (
    <Pop turn={names.length}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={open} style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
        <View style={styles.tall}>{photo}</View><Text weight="semibold" size={17} numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ marginTop: 6 }}>Perfil</Text><Text size={14} tone={color.soft} numberOfLines={2} maxFontSizeMultiplier={1.15} style={{ textAlign: 'center' }}>Tus ajustes</Text>
      </Pressable>
    </Pop>
  ) : (
    <Pop turn={names.length} share={rest || 1}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={open} style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
        {photo}
        <View style={{ flex: 1 }}><Text weight="semibold" size={17} numberOfLines={1} maxFontSizeMultiplier={1.15}>{me.bird.name}</Text><Text size={14} tone={color.soft} maxFontSizeMultiplier={1.15}>Mi perfil y los ajustes</Text></View>
        <Glyph d={NEXT} size={20} stroke={color.soft} />
      </Pressable>
    </Pop>
  );
  return (
    <View style={styles.cover}>
      <Animated.View style={[styles.veil, { opacity: up }]}><Pressable aria-hidden focusable={false} onPress={onClose} style={{ flex: 1 }} /></Animated.View>
      <Animated.View role="dialog" aria-modal aria-label="Todas las secciones" style={[styles.panel, { bottom: floor, maxHeight: height - floor - Math.max(top, 20) - 12, opacity: up, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [90, 0] }) }] }]}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.inside} bounces={false}>
          <View style={{ paddingHorizontal: 4, marginBottom: 6 }}><Text weight="bold" size={25} accessibilityRole="header">¿A dónde volamos?</Text><Text size={15}>Todo lo del nido, de un vistazo.</Text></View>
          {Array.from({ length: rows }, (_, row) => (
            <View key={row} style={styles.row}>
              {names.slice(row * ROW, (row + 1) * ROW).map((name, i) => {
                const { label, tone, d } = SECTIONS[name]!, on = name === here;
                return (
                  <Pop key={name} turn={row * ROW + i}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${glance[name]!.toLowerCase()}`} aria-selected={on} onPress={() => onVisit(name)} style={({ pressed }) => [styles.tile, on && { backgroundColor: color.yellow }, pressed && styles.pressed]}>
                      <Badge d={d} tone={tone} size={50} /><Text weight="semibold" size={17} numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ marginTop: 6 }}>{label}</Text>
                      <Text size={14} tone={on ? color.ink : color.soft} numberOfLines={2} maxFontSizeMultiplier={1.15} style={{ textAlign: 'center' }}>{glance[name]}</Text>
                    </Pressable>
                  </Pop>
                );
              })}
              {rest && row === rows - 1 ? profile : null}
            </View>
          ))}
          {rest ? null : <View style={styles.row}>{profile}</View>}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(69, 16, 49, 0.5)' },
  panel: { position: 'absolute', left: 0, right: 0, maxWidth: 640, marginHorizontal: 'auto', borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: color.pink, overflow: 'hidden' },
  inside: { paddingTop: 20, paddingHorizontal: 16, paddingBottom: BAR_CURVE + NEST_RISE + 12, gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  tile: { flex: 1, alignItems: 'center', paddingTop: 12, paddingBottom: 11, paddingHorizontal: 4, borderRadius: 26, backgroundColor: color.white },
  pressed: { transform: [{ scale: 0.96 }] },
  profile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingLeft: 12, paddingRight: 12, borderRadius: 26, backgroundColor: color.white },
  tall: { height: 50, justifyContent: 'center' },
  photo: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  bird: { position: 'absolute', left: -13, top: 1 },
});
