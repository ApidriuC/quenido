import { useState } from 'react';
import { Linking, Platform, StyleSheet, Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import { daysBetween, shortDate } from '../../domain/calendar/dates';
import type { Result } from '../../domain/shared/result';
import { awayText, hourText } from '../copy/calendar';
import { errorText } from '../copy/errors';
import { GROUPS } from '../copy/reminders';
import { useCheer } from '../session/CheerProvider';
import { useReminders } from '../session/ReminderProvider';
import { useSession } from '../session/SessionProvider';
import { color, plumes } from '../theme/theme';
import { Button, Card, ErrorText, Text } from './ui';

const WEB = Platform.OS === 'web', OFF = plumes.gris.main, THUMB = WEB ? { activeThumbColor: color.white } : {}, MOUSE = WEB && matchMedia('(hover: hover) and (pointer: fine)').matches;
// Las noticas, los oficios y la racha los avisa el servidor, y a la app instalada solo le llega lo que ella misma programa.
const CHOICES = GROUPS.filter(({ id }) => WEB || !['notes', 'chores', 'streak'].includes(id)), PROMISE = `Te avisamos antes de cada pago, cita y fecha especial${WEB ? ', cuando te toque un oficio, cuando te dejen una notica y si la racha se va a apagar' : ''}.`;

function useAttempt(work: () => Promise<Result | null>, joy: string) {
  const cheer = useCheer(), [busy, setBusy] = useState(false), [wrong, setWrong] = useState('');
  const run = async () => { setBusy(true); setWrong(''); const tried = await work(); setBusy(false); if (tried?.ok) cheer(joy); else if (tried) setWrong(errorText(tried)); };
  return { busy, wrong, press: () => void run() };
}

function EnableButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { enable } = useReminders(), { busy, wrong, press } = useAttempt(enable, '¡Avisos activados!');
  return <View style={[{ gap: 8 }, style]}><Button label="Activar avisos" height={48} busy={busy} style={{ paddingHorizontal: 8 }} onPress={press} /><ErrorText>{wrong}</ErrorText></View>;
}

function TestAlert() {
  const { test } = useReminders(), { busy, wrong, press } = useAttempt(test, '¡Ahí te va!');
  return <View style={{ marginTop: 14, gap: 8 }}><Button label="Mandarme uno de prueba" look="ghost" height={46} busy={busy} onPress={press} /><ErrorText>{wrong}</ErrorText></View>;
}

export function ReminderOffer() {
  const { known, change } = useReminders();
  if (!known || known.permission !== 'unasked' || known.settings.offered) return null;
  return (
    <Card style={{ backgroundColor: color.mint, gap: 10 }}>
      <Text weight="bold" size={20}>Que no se les pase nada</Text>
      <Text>{PROMISE}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}><EnableButton style={styles.wide} /><Button label="Ahora no" look="white" height={48} style={styles.half} onPress={() => change({ offered: true })} /></View>
    </Card>
  );
}

export function ReminderCard() {
  const { known, next, change } = useReminders(), { date } = useSession();
  if (!known) return null;
  const { permission, settings } = known, away = next ? daysBetween(date, next.date) : 0;
  return (
    <Card>
      <Text weight="bold" size={20} accessibilityRole="header">Recordatorios</Text>
      {permission === 'granted' ? (
        <>
          {CHOICES.map(({ id, label, note }) => (
            <View key={id} style={styles.row}>
              <View style={{ flex: 1 }}><Text weight="medium">{label}</Text><Text size={14} tone={color.soft}>{note}</Text></View>
              <Switch accessibilityLabel={`Avisos de ${label.toLowerCase()}`} value={settings[id]} onValueChange={(on) => change({ [id]: on })} trackColor={{ true: color.blue, false: OFF }} ios_backgroundColor={OFF} thumbColor={color.white} {...THUMB} />
            </View>
          ))}
          <View style={styles.next}>
            <Text size={14} tone={color.soft}>{next ? `Próximo aviso: ${(away < 7 ? awayText(away) : shortDate(next.date)).toLowerCase()}, ${hourText(next.time)}` : 'Próximo aviso'}</Text>
            <Text weight="medium" size={15}>{next ? `«${next.title}»` : 'Por ahora no hay nada por avisar.'}</Text>
          </View>
          <TestAlert />
        </>
      ) : permission === 'missing' ? (
        <Text size={15} style={{ marginTop: 6 }}>{MOUSE ? 'Este navegador no puede mostrar avisos. Actívalos desde tu celular o prueba con Chrome o Edge.' : 'Los avisos llegan cuando Quenido está en la pantalla de inicio. En Safari toca Compartir, luego Agregar a inicio, y ábrela desde el ícono.'}</Text>
      ) : permission === 'denied' && WEB ? (
        <Text size={15} style={{ marginTop: 6 }}>{MOUSE ? 'Los avisos están apagados. Se prenden en los permisos de esta página, en el botón que está junto a la dirección.' : 'Los avisos están apagados. En el iPhone se prenden en Ajustes, Notificaciones, Quenido.'}</Text>
      ) : permission === 'denied' ? (
        <View style={styles.ask}><Text size={15}>Los avisos de Quenido están apagados en los ajustes del iPhone.</Text><Button label="Abrir ajustes" look="ghost" height={46} onPress={() => void Linking.openSettings()} /></View>
      ) : (
        <View style={styles.ask}><Text size={15}>{PROMISE}</Text><EnableButton /></View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, marginTop: 10 },
  next: { marginTop: 14, padding: 12, borderRadius: 18, backgroundColor: color.blush },
  ask: { gap: 12, marginTop: 6 },
  wide: { flex: 3 },
  half: { flex: 2, paddingHorizontal: 8 },
});
