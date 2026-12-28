import type { BillState } from '../money/overview';
import { daysBetween, daysInMonth, parts, type IsoDate } from './dates';
import type { EventKind, NestEvent } from './events';
import { nextOccurrence, occursOn } from './recurrence';

export type Birthday = { who: string; name: string; day: string };
export type AgendaSource = { events: NestEvent[]; birthdays: Birthday[]; paydays: number[]; bills: BillState[] };
type Celebration = { type: 'event'; event: NestEvent } | { type: 'birthday'; birthday: Birthday };
export type AgendaItem = Celebration | { type: 'payday'; times: number } | { type: 'bill'; bill: BillState };
export type Coming = { item: Celebration; kind: EventKind; date: IsoDate; daysLeft: number };

const fallsOn = (day: number, date: IsoDate) => { const p = parts(date); return p.day === Math.min(day, daysInMonth(p.year, p.month)); };
// El año verdadero no se conoce: se usa uno bisiesto para que también existan los del 29 de febrero.
export const yearly = ({ day }: Birthday) => ({ startsOn: `1904-${day}`, repeats: 'year' as const });
const byHour = (a: NestEvent, b: NestEvent) => (a.startsAt ?? '').localeCompare(b.startsAt ?? '') || a.title.localeCompare(b.title);
const hourOf = ({ item }: Coming) => (item.type === 'event' ? item.event.startsAt ?? '' : '');

export function itemsOn({ events, birthdays, paydays, bills }: AgendaSource, date: IsoDate): AgendaItem[] {
  const times = paydays.filter((day) => fallsOn(day, date)).length;
  return [
    ...events.filter((event) => occursOn(event, date)).sort(byHour).map((event) => ({ type: 'event' as const, event })),
    ...birthdays.filter((birthday) => occursOn(yearly(birthday), date)).map((birthday) => ({ type: 'birthday' as const, birthday })),
    ...(times ? [{ type: 'payday' as const, times }] : []),
    ...bills.filter((bill) => date >= bill.createdOn && fallsOn(bill.dueDay, date)).map((bill) => ({ type: 'bill' as const, bill })),
  ];
}

export function comingUp({ events, birthdays }: Pick<AgendaSource, 'events' | 'birthdays'>, from: IsoDate): Coming[] {
  const next = (item: Celebration, kind: EventKind, date: IsoDate | null): Coming[] => (date ? [{ item, kind, date, daysLeft: daysBetween(from, date) }] : []);
  return [
    ...events.flatMap((event) => next({ type: 'event', event }, event.kind, nextOccurrence(event, from))),
    ...birthdays.flatMap((birthday) => next({ type: 'birthday', birthday }, 'special', nextOccurrence(yearly(birthday), from))),
  ].sort((a, b) => a.date.localeCompare(b.date) || hourOf(a).localeCompare(hourOf(b)));
}
