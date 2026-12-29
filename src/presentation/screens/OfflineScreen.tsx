import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LostSignal } from '../art/LostSignal';
import { Scene } from '../art/Scene';
import { Stage } from '../art/stage';
import { Button, Card, Text, TextButton } from '../components/ui';
import { useSize } from '../components/useSize';
import { cutWords } from '../copy/connection';

export function OfflineScreen({ busy, onRetry, onLeave }: { busy: boolean; onRetry: () => void; onLeave: () => void }) {
  const wide = useSize() !== 'phone', { bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <View style={StyleSheet.absoluteFill}>
        <Stage.Provider value={wide ? 0 : null}><Scene height={844} nestY={400} scale={1.3} sun={[318, 92]} fill label="Dos pajaritos buscan señal desde su nido"><LostSignal /></Scene></Stage.Provider>
      </View>
      <Card style={[styles.card, { bottom: bottom + 24 }]}>
        <Text weight="bold" size={28} accessibilityRole="header" style={{ textAlign: 'center' }}>{cutWords.title}</Text>
        <Text size={17} accessibilityRole="alert" style={{ textAlign: 'center', marginBottom: 8 }}>{cutWords.body}</Text>
        <Button label={cutWords.retry} busy={busy} onPress={onRetry} /><TextButton label="Cerrar sesión" onPress={onLeave} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({ card: { position: 'absolute', alignSelf: 'center', width: '92%', maxWidth: 440, gap: 8, paddingTop: 22 } });
