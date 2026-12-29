import { useRouter } from 'expo-router';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { BirdIcon } from '../art/Bird';
import { SECTIONS, sectionLabel } from '../copy/sections';
import { useNest } from '../session/SessionProvider';
import { useCounts } from '../session/useCounts';
import { color, plumes } from '../theme/theme';
import { useGlide } from './motion';
import { Count, type TabProps } from './TabBar';
import { Glyph, Text } from './ui';

const TALL = 56, GAP = 6;

export function SideBar({ state, navigateToTab }: TabProps) {
  const router = useRouter(), { me, partner } = useNest(), place = useGlide(state.index), plume = plumes[me.bird.color], step = TALL + GAP, counts = useCounts();
  return (
    <View style={styles.wall}>
      <View style={styles.bar}>
        <View style={styles.brand}>
          <View style={{ flexDirection: 'row' }} aria-hidden><BirdIcon plume={plume} size={46} /><View style={{ marginLeft: -8 }}><BirdIcon plume={plumes[partner?.bird.color ?? 'gris']} size={46} flip /></View></View>
          <Text weight="bold" size={30}>Quenido</Text>
        </View>
        <View accessibilityRole="tablist" aria-orientation="vertical" style={{ gap: GAP }}>
          <Animated.View pointerEvents="none" aria-hidden style={[styles.thumb, { transform: [{ translateY: place.interpolate({ inputRange: [0, 1], outputRange: [0, step] }) }] }]} />
          {state.routes.map((route, i) => {
            const tab = SECTIONS[route.name], on = state.index === i, tone = on ? color.ink : color.soft, count = counts[route.name] ?? 0;
            if (!tab) return null;
            return (
              <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={sectionLabel(route.name, count)} aria-selected={on} onPress={() => { if (!on) navigateToTab(route.key); }} style={styles.tab}>
                <Glyph d={tab.d} size={24} stroke={tone} /><Text weight="semibold" size={17} tone={tone} style={{ flex: 1 }}>{tab.label}</Text>{count ? <Count count={count} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={() => router.push('/profile')} style={({ pressed }) => [styles.profile, pressed && { opacity: 0.75 }]}>
          <View style={[styles.photo, { backgroundColor: plume.belly }]}><View style={styles.bird}><BirdIcon plume={plume} size={62} /></View></View>
          <View style={{ flex: 1 }}><Text weight="semibold" numberOfLines={1}>{me.bird.name}</Text><Text size={14} tone={color.soft}>Mi perfil</Text></View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { zIndex: 1, width: 248, padding: 16, paddingRight: 0, backgroundColor: color.pink },
  bar: { flex: 1, paddingVertical: 20, paddingHorizontal: 12, borderRadius: 32, backgroundColor: color.white, boxShadow: '0px 6px 20px rgba(69, 16, 49, 0.1)' },
  brand: { gap: 4, paddingHorizontal: 12, paddingBottom: 18 },
  tab: { height: TALL, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, borderRadius: 22 },
  thumb: { position: 'absolute', left: 0, right: 0, top: 0, height: TALL, borderRadius: 22, backgroundColor: color.yellow },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 28, backgroundColor: color.blush },
  photo: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  bird: { position: 'absolute', left: -13, top: 1 },
});
