import { parts, today, type IsoDate } from './dates';

export type Moment = { date: IsoDate; time: string };
export type Clock12 = { hour: number; minute: number; late: boolean };

const pad = (n: number) => String(n).padStart(2, '0');

export function toClock(time: string): Clock12 {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return { hour: hour % 12 || 12, minute, late: hour >= 12 };
}

export const fromClock = ({ hour, minute, late }: Clock12) => `${pad((hour % 12) + (late ? 12 : 0))}:${pad(minute)}`;
export const timeOf = (moment: Date) => `${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
export const momentOf = (now: Date): Moment => ({ date: today(now), time: timeOf(now) });

export function hoursBefore({ date, time }: Moment, hours: number): Moment {
  const text = new Date(Date.parse(`${date}T${time}:00Z`) - hours * 3_600_000).toISOString();
  return { date: text.slice(0, 10), time: text.slice(11, 16) };
}

export function toInstant({ date, time }: Moment): Date {
  const { year, month, day } = parts(date), [hour = 0, minute = 0] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute);
}
