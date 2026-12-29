import { useEffect, useReducer, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addDays, birthText, isoDate, monthGrid, monthName, monthTitle, parts, shiftMonth, weekday, weekdayName, type IsoDate } from '../../domain/calendar/dates';
import { LAST_DAY } from '../../domain/calendar/events';
import { fromClock, toClock } from '../../domain/calendar/time';
import type { FieldName } from '../../domain/shared/result';
import { Svg } from 'react-native-svg';
import { BirdIcon } from '../art/Bird';
import { Heart } from '../art/Scene';
import { fullDate, hourText } from '../copy/calendar';
import { DAY_SETS } from '../copy/chores';
import { nearDate } from '../copy/money';
import { color, plumes, type Plume } from '../theme/theme';
import { onSpace } from './fields';
import { FieldIssue, useField, wrongBox } from './form';
import { Slide, Unfold } from './motion';
import { BACK, Button, Glyph, Label, NEXT, Pills, Segment, Text, input } from './ui';

const CALENDAR = 'M5 6h14v14H5zM5 11h14M9 4v4M15 4v4', DOWN = 'M6 9l6 6 6-6', CLOCK = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2';
export const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
type Zoom = 'days' | 'months' | 'years';
const DEPTH: Record<Zoom, number> = { days: 0, months: 1e5, years: 2e5 };

type FlapProps = { label: string; text: string; name?: FieldName; open: boolean; glyph?: string; back?: string; onToggle: () => void; children?: ReactNode };
function Flap({ label, text, name, open, glyph = CALENDAR, back, onToggle, children }: FlapProps) {
  const { box, wrong, issue, fit } = useField(name), [opened, show] = useReducer((times: number) => times + 1, 0);
  useEffect(() => { if (opened && box.current) fit(box.current); }, [opened, box, fit]);
  return (
    <View ref={box} collapsable={false}>
      <Label>{label}</Label>
      <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${label}: ${text}${issue ? `. ${issue}` : ''}`} onPress={onToggle} style={[input, styles.flap, back ? { backgroundColor: back, borderColor: back } : null, wrong && wrongBox]}>
        <Glyph d={glyph} size={20} stroke={color.heart} /><Text weight="medium" numberOfLines={1} style={{ flex: 1 }}>{text}</Text><Glyph d={DOWN} size={18} width={2.4} />
      </Pressable>
      <FieldIssue>{issue}</FieldIssue>
      <Unfold open={open} onOpen={show}>{children}</Unfold>
    </View>
  );
}

const Perch = ({ plume, children }: { plume?: Plume; children: ReactNode }) => (
  <View style={[styles.panel, { marginTop: plume ? 38 : 8 }]}>{plume ? <View pointerEvents="none" style={styles.bird}><BirdIcon plume={plume} size={56} flip /></View> : null}{children}</View>
);

const Oval = ({ label, spoken, on, off, today, mark, onPress }: { label: string; spoken?: string; on: boolean; off?: boolean; today?: boolean; mark?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={onPress} style={[styles.oval, today && { backgroundColor: color.blush }, on && { backgroundColor: color.yellow }, off && { opacity: 0.3 }]}>
    <Text weight="semibold">{label}</Text>
    {mark ? <View pointerEvents="none" style={styles.mark}><Svg width={12} height={11} viewBox="-13 -12 26 24"><Heart x={0} y={1} scale={1.35} /></Svg></View> : null}
  </Pressable>
);

type PanelProps = { value: IsoDate | ''; now: IsoDate; last: IsoDate; start: IsoDate; zoom: Zoom; plume?: Plume; busy?: (date: IsoDate) => boolean; onPick: (date: IsoDate) => void };
function DatePanel({ value, now, last, start, zoom: first, plume, busy, onPick }: PanelProps) {
  const from = parts(value || start), chosen = value ? parts(value) : null, limit = parts(last);
  const [zoom, setZoom] = useState<Zoom>(first), [view, setView] = useState({ year: from.year, month: from.month });
  const base = view.year - (view.year % 12), step = { days: 1, months: 12, years: 144 }[zoom], move = (by: number) => () => setView(shiftMonth(view.year, view.month, by * step));
  const heading = zoom === 'days' ? monthTitle(view.year, view.month) : zoom === 'months' ? String(view.year) : `${base} a ${base + 11}`;
  const end = { days: view.year * 12 + view.month >= limit.year * 12 + limit.month, months: view.year >= limit.year, years: base + 11 >= limit.year }[zoom];
  return (
    <Perch plume={plume}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Anterior" style={styles.arrow} onPress={move(-1)}><Glyph d={BACK} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityHint="Cambia entre días, meses y años" style={styles.heading} onPress={() => setZoom(zoom === 'days' ? 'months' : 'years')}><Text weight="bold" size={17}>{heading}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" accessibilityState={{ disabled: end }} disabled={end} style={[styles.arrow, end && { opacity: 0.35 }]} onPress={move(1)}><Glyph d={NEXT} /></Pressable>
      </View>
      <Slide at={view.year * 12 + view.month + DEPTH[zoom]} style={styles.grid}>
        {zoom === 'days' ? (
          <>
            {WEEK.map((day, i) => <View key={`d${i}`} style={styles.week} aria-hidden><Text weight="semibold" size={14} tone={color.soft}>{day}</Text></View>)}
            {monthGrid(view.year, view.month).map((date, i) => <View key={i} style={styles.day}>{date ? <Oval label={String(parts(date).day)} spoken={`${birthText(date)}${busy?.(date) ? ', ya tiene algo' : ''}`} mark={busy?.(date)} on={date === value} today={date === now} off={date > last} onPress={() => onPick(date)} /> : null}</View>)}
          </>
        ) : Array.from({ length: 12 }, (_, i) => (zoom === 'months'
          ? <View key={i} style={styles.box}><Oval label={monthName(i + 1).slice(0, 3)} spoken={monthName(i + 1)} on={chosen?.year === view.year && chosen.month === i + 1} off={isoDate(view.year, i + 1, 1) > last} onPress={() => { setView({ ...view, month: i + 1 }); setZoom('days'); }} /></View>
          : <View key={i} style={styles.box}><Oval label={String(base + i)} on={chosen?.year === base + i} off={base + i > limit.year} onPress={() => { setView({ ...view, year: base + i }); setZoom('months'); }} /></View>))}
      </Slide>
    </Perch>
  );
}

export function BirthField({ value, now, onChange }: { value: IsoDate; now: IsoDate; onChange: (date: IsoDate) => void }) {
  const [open, setOpen] = useState(false), { touch } = useField('birthDate');
  return (
    <Flap label="Fecha de nacimiento" name="birthDate" text={value ? birthText(value) : 'Elegir'} open={open} onToggle={() => setOpen(!open)}>
      <DatePanel value={value} now={now} last={addDays(now, -1)} start="2000-01-01" zoom={value ? 'days' : 'years'} onPick={(date) => { onChange(date); touch(); setOpen(false); }} />
    </Flap>
  );
}

export function AnniversaryField({ value, now, back, onChange }: { value: IsoDate | ''; now: IsoDate; back?: string; onChange: (date: IsoDate) => void }) {
  const [open, setOpen] = useState(false), { touch } = useField('startsOn');
  return (
    <Flap label="¿Desde cuándo están juntos?" name="startsOn" text={value ? birthText(value) : 'Elegir'} open={open} back={back} onToggle={() => setOpen(!open)}>
      <DatePanel value={value} now={now} last={now} start={now} zoom={value ? 'days' : 'years'} onPick={(date) => { onChange(date); touch(); setOpen(false); }} />
    </Flap>
  );
}

export function DateField({ value, now, onChange, plume = plumes.azul }: { value: IsoDate; now: IsoDate; onChange: (date: IsoDate) => void; plume?: Plume }) {
  const [open, setOpen] = useState(false), { touch } = useField('movedOn'), pick = (date: IsoDate) => { onChange(date); touch(); setOpen(false); };
  return (
    <Flap label="¿Cuándo?" name="movedOn" text={nearDate(value, now)} open={open} onToggle={() => setOpen(!open)}>
      <DatePanel value={value} now={now} last={now} start={now} zoom="days" plume={plume} onPick={pick} />
      <View style={{ marginTop: 10 }}><Pills options={[[now, 'Hoy'], [addDays(now, -1), 'Ayer']]} value={value} onPick={pick} /></View>
    </Flap>
  );
}

type EventDayProps = { value: IsoDate; now: IsoDate; busy: (date: IsoDate) => boolean; plume: Plume; onChange: (date: IsoDate) => void };
export function EventDayField({ value, now, busy, plume, onChange }: EventDayProps) {
  const [open, setOpen] = useState(false), { touch } = useField('startsOn'), pick = (date: IsoDate) => { onChange(date); touch(); setOpen(false); };
  const tomorrow = addDays(now, 1), saturday = addDays(now, (12 - weekday(now)) % 7), quick: [IsoDate, string][] = [[now, 'Hoy'], [tomorrow, 'Mañana']];
  return (
    <Flap label="Día" name="startsOn" text={fullDate(value, now)} open={open} onToggle={() => setOpen(!open)}>
      <DatePanel value={value} now={now} last={LAST_DAY} start={now} zoom="days" plume={plume} busy={busy} onPick={pick} />
      <View style={{ marginTop: 10 }}><Pills options={saturday > tomorrow ? [...quick, [saturday, 'Este sábado']] : quick} value={value} onPick={pick} /></View>
    </Flap>
  );
}

const MINUTES: [string, string][] = [['0', ':00'], ['15', ':15'], ['30', ':30'], ['45', ':45']];
type TimeProps = { label?: string; none?: string; value: string | null; plume: Plume; onChange: (time: string | null) => void };
export function TimeField({ label = 'Hora', none = 'Todo el día', value, plume, onChange }: TimeProps) {
  const [open, setOpen] = useState(false), { touch } = useField('startsAt'), clock = toClock(value ?? '19:00');
  const set = (part: Partial<typeof clock>) => { onChange(fromClock({ ...clock, ...part })); touch(); };
  return (
    <Flap label={label} name="startsAt" glyph={CLOCK} text={value ? hourText(value) : none} open={open} onToggle={() => setOpen(!open)}>
      <Perch plume={plume}>
        <View style={[styles.grid, { marginTop: 0 }]}>{Array.from({ length: 12 }, (_, i) => <View key={i} style={styles.hour}><Oval label={String(i + 1)} on={value !== null && clock.hour === i + 1} onPress={() => set({ hour: i + 1 })} /></View>)}</View>
        <View style={{ marginVertical: 10 }}><Segment back={color.blush} options={[['am', 'a. m.'], ['pm', 'p. m.']]} value={clock.late ? 'pm' : 'am'} onPick={(half) => set({ late: half === 'pm' })} /></View>
        <View style={styles.minutes}><Pills options={MINUTES} value={value === null ? '' : String(clock.minute)} onPick={(minute) => set({ minute: Number(minute) })} /></View>
        <Button label={none} look="ghost" height={44} style={{ marginTop: 8 }} onPress={() => { onChange(null); touch(); setOpen(false); }} />
      </Perch>
    </Flap>
  );
}

export function WeekField({ label, value, onChange }: { label: string; value: number[]; onChange: (days: number[]) => void }) {
  const { box, wrong, issue, touch } = useField('days'), pick = (days: number[]) => { onChange([...days].sort((a, b) => a - b)); touch(); };
  return (
    <View ref={box} collapsable={false}>
      <Label>{label}</Label>
      <View style={styles.toggles}>
        {WEEK.map((letter, day) => {
          const on = value.includes(day), flip = () => pick(on ? value.filter((one) => one !== day) : [...value, day]);
          return <Pressable key={day} role="checkbox" aria-checked={on} accessibilityLabel={weekdayName(day)} onPress={flip} {...onSpace(flip)} style={[styles.toggle, wrong && wrongBox, on && styles.lit]}><Text weight="semibold" tone={on ? color.white : color.ink}>{letter}</Text></Pressable>;
        })}
      </View>
      <FieldIssue>{issue}</FieldIssue>
      <View style={{ marginTop: 8 }}><Pills options={DAY_SETS} value={value.join()} onPick={(set) => pick(set.split(',').map(Number))} /></View>
    </View>
  );
}

export function DayField({ label, name, value, onChange }: { label: string; name?: FieldName; value: number | null; onChange: (day: number) => void }) {
  const [open, setOpen] = useState(false), { touch } = useField(name);
  return (
    <Flap label={label} name={name} text={value ? `Día ${value}${value === 31 ? ', o el último del mes' : ''}` : 'Elegir'} open={open} onToggle={() => setOpen(!open)}>
      <Perch>
        <Text weight="semibold" style={{ paddingHorizontal: 4, paddingBottom: 6 }}>¿Qué día del mes?</Text>
        <View style={styles.grid}>{Array.from({ length: 31 }, (_, i) => <View key={i} style={styles.day}><Oval label={String(i + 1)} on={value === i + 1} onPress={() => { onChange(i + 1); touch(); setOpen(false); }} /></View>)}</View>
      </Perch>
    </Flap>
  );
}

const styles = StyleSheet.create({
  toggles: { flexDirection: 'row', gap: 6 },
  toggle: { flex: 1, height: 46, borderWidth: 2, borderColor: color.white, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  lit: { borderColor: color.blue, backgroundColor: color.blue },
  flap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  panel: { padding: 10, borderRadius: 28, backgroundColor: color.white },
  bird: { position: 'absolute', right: 26, top: -42 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.blush },
  heading: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', backgroundColor: color.yellow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  week: { width: `${100 / 7}%`, alignItems: 'center', paddingBottom: 4 },
  day: { width: `${100 / 7}%`, height: 46, padding: 1.5 },
  hour: { width: `${100 / 6}%`, height: 54, padding: 2 },
  minutes: { padding: 8, borderRadius: 24, backgroundColor: color.blush },
  mark: { position: 'absolute', bottom: 3, left: 0, right: 0, alignItems: 'center' },
  box: { width: '25%', height: 58, padding: 3 },
  oval: { flex: 1, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomLeftRadius: 19, borderBottomRightRadius: 19 },
});
