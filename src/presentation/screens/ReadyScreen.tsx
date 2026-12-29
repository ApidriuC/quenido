import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { longDate, parts, type IsoDate } from '../../domain/calendar/dates';
import { Couple } from '../art/Couple';
import { Scene } from '../art/Scene';
import { Stage } from '../art/stage';
import { AnniversaryField } from '../components/calendar';
import { FormScroll } from '../components/form';
import { Button, ErrorText, Text, TextButton } from '../components/ui';
import { useSize } from '../components/useSize';
import { useAnniversary } from '../session/useAnniversary';
import { useNest, useSession } from '../session/SessionProvider';
import { color, plumes } from '../theme/theme';

const TONES = ['#2b50f0', '#ffd63d', '#ff6148', '#3fc39f', '#e01e63'];
const BITS = [[40, 120, 20], [92, 70, -30], [150, 132, 45], [214, 60, 10], [268, 118, -20], [330, 82, 60], [60, 220, -50], [322, 206, 25], [120, 30, 15], [290, 26, -40]] as const;
const sinceText = (date: IsoDate) => `${longDate(date)} de ${parts(date).year}`;

export function ReadyScreen() {
  const { setFlow, date } = useSession(), { me, partner } = useNest(), { bottom } = useSafeAreaInsets(), wide = useSize() !== 'phone', { day, setDay, form, save, known } = useAnniversary();
  return (
    <View style={{ flex: 1 }}>
      <View style={StyleSheet.absoluteFill}>
        <Stage.Provider value={wide ? 0 : null}><Scene height={844} nestY={360} scale={1.3} sun={[318, 92]} fill label="Los dos pajaritos juntos en su nido"><Couple alive mine={plumes[me.bird.color]} theirs={plumes[partner?.bird.color ?? 'gris']} /></Scene></Stage.Provider>
      </View>
      {BITS.map(([left, top, turn], i) => (
        <View key={i} style={{ position: 'absolute', left: `${left / 3.9}%`, top, width: i % 2 ? 10 : 14, height: i % 3 ? 10 : 18, borderRadius: i % 3 ? 9 : 4, backgroundColor: TONES[i % TONES.length], transform: [{ rotate: `${turn}deg` }] }} />
      ))}
      <FormScroll form={form} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: 120, paddingHorizontal: 16, paddingBottom: bottom + 24 }}>
        <View style={styles.low}>
          <View style={[styles.card, wide && styles.short]}>
            <Text weight="bold" size={32} accessibilityRole="header" style={{ textAlign: 'center' }}>¡Ya comparten nido!</Text>
            <Text size={18} style={{ textAlign: 'center', marginTop: 8, marginBottom: 18 }}>{me.bird.name} y {partner?.bird.name}</Text>
            {known ? (
              <>
                <View style={styles.known}><Text size={15}>Nuestro aniversario</Text><Text weight="bold" size={20} style={{ textAlign: 'center' }}>{sinceText(known.startsOn)}</Text></View>
                <Button label="Entrar a Quenido" onPress={() => setFlow(null)} />
              </>
            ) : (
              <View style={{ gap: 14 }}>
                <AnniversaryField value={day} now={date} back={color.blush} onChange={setDay} />
                <ErrorText>{form.error}</ErrorText>
                <Button label="Guardar aniversario" busy={form.busy} onPress={() => save()} />
                <TextButton label="Lo ponemos después" onPress={() => setFlow(null)} />
              </View>
            )}
          </View>
        </View>
      </FormScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  low: { flexGrow: 1, justifyContent: 'flex-end' },
  short: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  card: { paddingTop: 24, paddingHorizontal: 20, paddingBottom: 20, borderRadius: 32, backgroundColor: color.white },
  known: { alignItems: 'center', gap: 2, marginBottom: 18, paddingVertical: 14, borderRadius: 24, backgroundColor: color.blush },
});
