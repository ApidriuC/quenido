import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { itemsOn, type AgendaItem } from '../../domain/calendar/agenda';
import { isRealDate, parts, type IsoDate } from '../../domain/calendar/dates';
import { DateBird } from '../art/DateBird';
import { Columns, Page } from '../components/layout';
import { Chip } from '../components/icons';
import { MonthCalendar, type Month } from '../components/MonthCalendar';
import { Enter, Unfold } from '../components/motion';
import { Button, Card, PEN, PLUS, RoundButton, Text } from '../components/ui';
import { useSize } from '../components/useSize';
import { awayText, comingShort, fullDate, itemLook } from '../copy/calendar';
import { useDates } from '../session/useDates';
import { color, plumes } from '../theme/theme';

const FEW = 4, PERCHED = 54, SUNK = 7, FOLD = 'M6 15l6-6 6 6';
const monthOf = (date: IsoDate): Month => { const { year, month } = parts(date); return { year, month }; };

export function DatesScreen() {
  const router = useRouter(), focused = useIsFocused(), desk = useSize() === 'desk', { day, at } = useLocalSearchParams<{ day?: string; at?: string }>(), { nest, date, events, source, coming } = useDates(), unmarked = nest.partner && !events.some((event) => event.anniversary);
  const asked = day && isRealDate(day) ? day : null, [seen, setSeen] = useState(at), [picked, setPicked] = useState(asked), [last, setLast] = useState(asked ?? date), [shown, setShown] = useState(monthOf(asked ?? date));
  const open = (next: IsoDate | null) => { setPicked(next); if (next) { setShown(monthOf(next)); setLast(next); } };
  if (seen !== at) { setSeen(at); open(asked); }
  const items = itemsOn(source, last), add = () => router.push({ pathname: '/event', params: picked ? { day: picked } : {} });
  const edit = (item: AgendaItem) => () => (item.type === 'event' ? router.push({ pathname: '/event', params: { id: item.event.id } }) : item.type === 'bill' ? router.push({ pathname: '/bill', params: { id: item.bill.id } }) : router.push('/edit-profile'));
  const calendar = <MonthCalendar shown={shown} picked={picked} now={date} source={source} nest={nest} onTurn={(month) => { setShown(month); setPicked(null); }} onPick={(next) => open(next === picked ? null : next)} />;
  const agenda = (
    <>
      <Unfold open={picked !== null} gap={desk ? 16 : 12}>
        <Enter key={last} y={-12}><Card style={styles.card}>
          <View style={styles.between}><Text weight="bold" size={20} accessibilityRole="header" style={{ flex: 1 }}>{fullDate(last, date)}</Text><RoundButton label="Cerrar el día" d={FOLD} size={44} back={color.blush} onPress={() => open(null)} /></View>
          {items.length ? items.map((item, i) => {
            const { icon, title, note } = itemLook(item, nest);
            return (
              <View key={i} style={styles.row}>
                <Chip icon={icon} size={44} /><View style={{ flex: 1 }}><Text weight="semibold" size={17}>{title}</Text><Text size={14} tone={color.soft}>{note}</Text></View>
                {item.type === 'birthday' && item.birthday.who !== nest.me.userId ? null : <RoundButton label={`Editar ${title}`} d={PEN} size={44} back={color.blush} onPress={edit(item)} />}
              </View>
            );
          }) : <Text tone={color.soft} style={{ marginTop: 4, marginBottom: 10 }}>Día libre. ¿Planeamos algo?</Text>}
          <Button label="Agregar algo este día" height={46} style={{ marginTop: 6 }} onPress={add} />
        </Card></Enter>
      </Unfold>
      <Card style={styles.card}>
        <Text weight="bold" size={20} accessibilityRole="header" style={{ marginBottom: 4 }}>Lo que viene</Text>
        {coming.length ? coming.slice(0, FEW).map((next) => {
          const { icon, title } = itemLook(next.item, nest);
          return (
            <Pressable key={next.item.type === 'event' ? next.item.event.id : next.item.birthday.who} accessibilityRole="button" accessibilityHint="Abre ese día en el calendario" onPress={() => open(next.date)} style={styles.row}>
              <Chip icon={icon} /><View style={{ flex: 1 }}><Text weight="semibold">{title}</Text><Text size={14} tone={color.soft}>{comingShort(next)}</Text></View><Text weight="semibold" size={15}>{awayText(next.daysLeft)}</Text>
            </Pressable>
          );
        }) : <Text tone={color.soft} style={{ marginVertical: 8 }}>Todavía no hay nada. ¿Cuál va a ser la primera cita?</Text>}
        {unmarked ? <Button label="Poner nuestro aniversario" look="ghost" height={46} style={{ marginTop: 6 }} onPress={() => router.push('/anniversary')} /> : null}
      </Card>
    </>
  );
  return (
    <Page>
      <View style={styles.between}>
        <Text weight="bold" size={34} accessibilityRole="header" style={{ flex: 1 }}>Nuestras fechas</Text>
        <View style={[styles.perch, { bottom: -(desk ? 16 : 12) - SUNK }]}><DateBird plume={plumes[nest.me.bird.color]} size={PERCHED} alive={focused} /></View>
        <RoundButton label="Agregar una fecha" d={PLUS} back={color.blue} stroke={color.white} onPress={add} />
      </View>
      {desk ? <Columns share={1.35} left={calendar} right={agenda} /> : <>{calendar}{agenda}</>}
    </Page>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perch: { position: 'absolute', right: 54 },
  card: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
});
