import { StyleSheet, View } from 'react-native';
import { cutWords, seenText } from '../copy/connection';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useRetry } from '../session/useRetry';
import { color } from '../theme/theme';
import { Text, TextButton } from './ui';

export function LastSeen() {
  const { online, origin, seenAt } = useSession(), retry = useRetry(), { busy, run } = useAction();
  if (online && origin !== 'stranded') return null;
  return (
    <View accessibilityRole="alert" style={styles.card}>
      <Text size={15} style={{ flex: 1 }}>{seenText(seenAt, online)}</Text>
      {online ? <TextButton label={busy ? 'Un momento…' : cutWords.retry} onPress={() => void run(retry)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ card: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 24, backgroundColor: color.white } });
