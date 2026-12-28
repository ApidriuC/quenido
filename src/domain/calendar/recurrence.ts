import { addDays, dayNumber, daysInMonth, isoDate, parts, type IsoDate } from './dates';

export type Repeats = 'none' | 'week' | 'month' | 'quarter' | 'half' | 'year';
export type Recurring = { startsOn: IsoDate; repeats: Repeats };

const MONTH_STEP: Record<Repeats, number> = { none: 0, week: 0, month: 1, quarter: 3, half: 6, year: 12 };

export function occursOn({ startsOn, repeats }: Recurring, date: IsoDate): boolean {
  if (repeats === 'none' || date <= startsOn) return date === startsOn;
  if (repeats === 'week') return (dayNumber(date) - dayNumber(startsOn)) % 7 === 0;
  const s = parts(startsOn), d = parts(date);
  return d.day === Math.min(s.day, daysInMonth(d.year, d.month)) && (d.year * 12 + d.month - s.year * 12 - s.month) % MONTH_STEP[repeats] === 0;
}

export function occurrences(event: Recurring, from: IsoDate, until: IsoDate): IsoDate[] {
  const days: IsoDate[] = [];
  for (let day = nextOccurrence(event, from); day && day <= until; day = nextOccurrence(event, addDays(day, 1))) days.push(day);
  return days;
}

export function nextOccurrence({ startsOn, repeats }: Recurring, from: IsoDate): IsoDate | null {
  if (startsOn >= from) return startsOn;
  if (repeats === 'none') return null;
  if (repeats === 'week') return addDays(from, (7 - ((dayNumber(from) - dayNumber(startsOn)) % 7)) % 7);
  const s = parts(startsOn), f = parts(from), step = MONTH_STEP[repeats];
  const passed = Math.floor((f.year * 12 + f.month - s.year * 12 - s.month) / step) * step;
  for (let index = s.year * 12 + s.month - 1 + passed; ; index += step) {
    const year = Math.floor(index / 12), month = (index % 12) + 1, date = isoDate(year, month, Math.min(s.day, daysInMonth(year, month)));
    if (date >= from) return date;
  }
}
