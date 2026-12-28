import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BAR_CURVE, color, depth } from '../theme/theme';
import { Thumb, useGlide } from './motion';
import { Glyph, Text } from './ui';

const TABS: Record<string, { label: string; d: string }> = {
  home: { label: 'Inicio', d: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
  money: { label: 'Dinero', d: 'M4 8h16v11H4zM4 8l11-4v4M15 13.5h2' },
  dates: { label: 'Fechas', d: 'M5 6h14v14H5zM5 11h14M9 4v4M15 4v4' },
  goals: { label: 'Metas', d: 'M12 3c4 0 7 6 7 10a7 7 0 0 1-14 0c0-4 3-10 7-10z' },
  notes: { label: 'Noticas', d: 'M5 4h14v10l-6 6H5zM19 14h-6v6' },
};

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export function TabBar({ state, navigateToTab }: Props) {
  const { bottom } = useSafeAreaInsets(), place = useGlide(state.index);
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(bottom - 8, 12) }]}>
      <Thumb place={place} index={state.index} count={state.routes.length} gap={4} box={styles.rail} style={styles.thumb} />
      {state.routes.map((route, i) => {
        const tab = TABS[route.name], on = state.index === i, tone = on ? color.ink : color.soft;
        if (!tab) return null;
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: on }} onPress={() => { if (!on) navigateToTab(route.key); }} style={styles.tab}>
            <Glyph d={tab.d} stroke={tone} /><Text weight="semibold" size={13} tone={tone} numberOfLines={1} maxFontSizeMultiplier={1.1}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 4, marginTop: -BAR_CURVE, paddingTop: 8, paddingHorizontal: 10, borderTopLeftRadius: BAR_CURVE, borderTopRightRadius: BAR_CURVE, backgroundColor: color.white, boxShadow: depth.bar },
  rail: { left: 10, right: 6, top: 8, height: 58 },
  thumb: { borderRadius: 22, backgroundColor: color.yellow },
  tab: { flex: 1, height: 58, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
