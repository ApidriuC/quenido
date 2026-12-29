import { PATTERNS } from '../shared/patterns';

export type IsoDate = string;
export type DateParts = { year: number; month: number; day: number };

const DAY = 86_400_000;
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const pad = (n: number, size = 2) => String(n).padStart(size, '0');
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const weekdayName = (day: number) => WEEKDAYS[day] ?? '';
export const monthName = (month: number) => MONTHS[month - 1] ?? '';
export const isoDate = (year: number, month: number, day: number): IsoDate => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
export const today = (now = new Date()): IsoDate => isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());

export function parts(date: IsoDate): DateParts {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
}

export function isRealDate(date: string): boolean {
  if (!PATTERNS.date.test(date)) return false;
  const { year, month, day } = parts(date);
  return day <= daysInMonth(year, month);
}

export const dayNumber = (date: IsoDate) => { const p = parts(date); return Date.UTC(p.year, p.month - 1, p.day) / DAY; };
export const addDays = (date: IsoDate, days: number): IsoDate => new Date((dayNumber(date) + days) * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: IsoDate, to: IsoDate) => dayNumber(to) - dayNumber(from);
export const weekday = (date: IsoDate) => (((dayNumber(date) + 3) % 7) + 7) % 7;
export const sameMonth = (a: IsoDate, b: IsoDate) => a.slice(0, 7) === b.slice(0, 7);

export function shiftMonth(year: number, month: number, by: number) {
  const index = year * 12 + month - 1 + by;
  return { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 };
}

export function ageOn(birth: IsoDate, date: IsoDate): number {
  const b = parts(birth), d = parts(date);
  return d.year - b.year - (d.month < b.month || (d.month === b.month && d.day < b.day) ? 1 : 0);
}

export const longDate = (date: IsoDate) => { const p = parts(date); return `${capital(WEEKDAYS[weekday(date)]!)} ${p.day} de ${monthName(p.month)}`; };
export const shortDate = (date: IsoDate) => { const p = parts(date); return `${p.day} ${monthName(p.month).slice(0, 3)}`; };
export const monthTitle = (year: number, month: number) => `${capital(monthName(month))} ${year}`;
export const birthText = (date: IsoDate) => { const p = parts(date); return `${p.day} de ${monthName(p.month)} de ${p.year}`; };

export function monthGrid(year: number, month: number): (IsoDate | null)[] {
  const lead = weekday(isoDate(year, month, 1)), days = daysInMonth(year, month);
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => (i < lead || i >= lead + days ? null : isoDate(year, month, i - lead + 1)));
}
