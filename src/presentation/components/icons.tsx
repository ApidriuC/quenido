import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { iconOf, iconsFor, type Icon, type IconSet } from '../art/icons';
import { color } from '../theme/theme';
import { Unfold } from './motion';
import { Glyph, Label, TextButton } from './ui';

export const Badge = ({ d, tone, size }: { d: string; tone: string; size: number }) => (
  <View style={{ width: size, height: size, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: `${tone}24` }}><Glyph d={d} size={Math.round(size * 0.55)} stroke={tone} /></View>
);
export function Chip({ icon, size = 42 }: { icon: string; size?: number }) {
  const { d, tone } = iconOf(icon);
  return <Badge d={d} tone={tone} size={size} />;
}

const FEW = 14;
export function IconPicker({ set, value, onPick }: { set: IconSet; value: string; onPick: (icon: string) => void }) {
  const all = iconsFor(set), [open, setOpen] = useState(() => all.findIndex((icon) => icon.id === value) >= FEW);
  const grid = (icons: Icon[]) => (
    <View style={styles.icons}>
      {icons.map(({ id, label, tone, d }) => (
        <View key={id} style={styles.cell}>
          <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={value === id} onPress={() => onPick(id)} style={[styles.icon, value === id && { backgroundColor: color.blue }]}>
            <Glyph d={d} size={24} stroke={value === id ? color.white : tone} />
          </Pressable>
        </View>
      ))}
    </View>
  );
  return (
    <View>
      <Label>Ícono</Label>
      <View style={{ gap: 6 }}>{grid(all.slice(0, FEW))}<Unfold open={open} gap={6}>{grid(all.slice(FEW))}</Unfold></View>
      <TextButton label={open ? 'Ver menos' : 'Ver más íconos'} onPress={() => setOpen(!open)} />
    </View>
  );
}

const styles = StyleSheet.create({
  icons: { flexDirection: 'row', flexWrap: 'wrap', margin: -3 },
  cell: { width: `${100 / 7}%`, padding: 3 },
  icon: { height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
});
