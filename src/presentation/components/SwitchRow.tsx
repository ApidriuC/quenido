import { Platform, StyleSheet, Switch, View } from 'react-native';
import { color, plumes } from '../theme/theme';
import { Text } from './ui';

const OFF = plumes.gris.main, THUMB = Platform.OS === 'web' ? { activeThumbColor: color.white } : {};

type SwitchRowProps = { label: string; note: string; spoken?: string; strong?: boolean; on: boolean; onChange: (on: boolean) => void };
export function SwitchRow({ label, note, spoken = label, strong = false, on, onChange }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>{strong ? <Text weight="bold" size={20} accessibilityRole="header">{label}</Text> : <Text weight="medium">{label}</Text>}<Text size={14} tone={color.soft}>{note}</Text></View>
      <Switch accessibilityLabel={spoken} value={on} onValueChange={onChange} trackColor={{ true: color.blue, false: OFF }} ios_backgroundColor={OFF} thumbColor={color.white} {...THUMB} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 } });
