import { Pressable, StyleSheet, View } from 'react-native';
import { itemsOn, type AgendaSource } from '../../domain/calendar/agenda';
import { monthGrid, monthTitle, parts, shiftMonth, type IsoDate } from '../../domain/calendar/dates';
import type { Nest } from '../../domain/nest/nest';
import { iconOf } from '../art/icons';
import { fullDate, itemLook } from '../copy/calendar';
import { color } from '../theme/theme';
import { WEEK } from './calendar';
import { Slide } from './motion';
import { BACK, Card, Glyph, NEXT, RoundButton, Text } from './ui';

export type Month = { year: number; month: number };
type Props = { shown: Month; picked: IsoDate | null; now: IsoDate; source: AgendaSource; nest: Nest; onTurn: (month: Month) => void; onPick: (date: IsoDate) => void };

export function MonthCalendar({ shown: { year, month }, picked, now, source, nest, onTurn, onPick }: Props) {
  const today = parts(now), away = today.year !== year || today.month !== month, turn = (by: number) => () => onTurn(shiftMonth(year, month, by));
  return (
    <Card style={styles.card}>
      <View style={styles.bar}>
        <RoundButton label="Mes anterior" d={BACK} size={44} back={color.blush} onPress={turn(-1)} />
        <View style={styles.title}>
          <Text weight="bold" size={20} accessibilityRole="header" accessibilityLiveRegion="polite">{monthTitle(year, month)}</Text>
          {away ? <Pressable accessibilityRole="button" accessibilityLabel="Volver a este mes" onPress={() => onTurn(today)} style={styles.today}><Text weight="semibold" size={15}>Hoy</Text></Pressable> : null}
        </View>
        <RoundButton label="Mes siguiente" d={NEXT} size={44} back={color.blush} onPress={turn(1)} />
      </View>
      <View style={styles.grid}>
        {WEEK.map((day, i) => <View key={`d${i}`} style={styles.week} aria-hidden><Text weight="semibold" size={14} tone={color.soft}>{day}</Text></View>)}
      </View>
      <Slide at={year * 12 + month} style={styles.grid}>
        {monthGrid(year, month).map((date, i) => {
          if (!date) return <View key={i} style={styles.cell} />;
          const looks = itemsOn(source, date).map((item) => itemLook(item, nest)), on = date === picked, many = looks.length > 2, tone = on ? color.white : color.ink;
          return (
            <View key={i} style={styles.cell}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={[fullDate(date, now), looks.map((look) => look.title).join(', ')].filter(Boolean).join(': ')} onPress={() => onPick(date)}
                style={[styles.day, looks.length > 0 && { backgroundColor: '#fff0f6' }, date === now && { backgroundColor: color.yellow }, on && { backgroundColor: color.blue }]}>
                <Text weight="semibold" tone={tone} maxFontSizeMultiplier={1.1}>{parts(date).day}</Text>
                <View style={styles.marks}>
                  {looks.slice(0, many ? 1 : 2).map(({ icon }, k) => { const { d, tone: own } = iconOf(icon); return <Glyph key={k} d={d} size={17} width={2.5} stroke={on ? color.white : own} />; })}
                  {many ? <Text weight="semibold" size={13} tone={tone} maxFontSizeMultiplier={1.1}>+{looks.length - 1}</Text> : null}
                </View>
              </Pressable>
            </View>
          );
        })}
      </Slide>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 10, paddingHorizontal: 8, paddingBottom: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingBottom: 6 },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  today: { height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: color.yellow },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  week: { width: `${100 / 7}%`, alignItems: 'center', paddingBottom: 2 },
  cell: { width: `${100 / 7}%`, padding: 1.5 },
  day: { height: 50, paddingTop: 5, borderRadius: 16, alignItems: 'center', gap: 1 },
  marks: { flexDirection: 'row', alignItems: 'center', height: 18, gap: 2 },
});
