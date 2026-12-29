import type { AgendaItem, Coming } from '../../domain/calendar/agenda';
import { longDate, parts, shortDate, weekday, type IsoDate } from '../../domain/calendar/dates';
import type { Repeats } from '../../domain/calendar/recurrence';
import { toClock } from '../../domain/calendar/time';
import { formatMoney } from '../../domain/money/money';
import { payEach, type Nest } from '../../domain/nest/nest';

export const REPEATS: [Exclude<Repeats, 'none'>, string][] = [['week', 'Cada semana'], ['month', 'Cada mes'], ['quarter', 'Cada 3 meses'], ['half', 'Cada 6 meses'], ['year', 'Cada año']];
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function hourText(time: string) {
  const { hour, minute, late } = toClock(time);
  return `${hour}:${String(minute).padStart(2, '0')}\u00a0${late ? 'p' : 'a'}.\u00a0m.`;
}

export const shortDay = (date: IsoDate) => WEEKDAYS[weekday(date)]!;
export const awayText = (days: number) => ['Hoy', 'Mañana'][days] ?? `En ${days} días`;
export const fullDate = (date: IsoDate, now: IsoDate) => (parts(date).year === parts(now).year ? longDate(date) : `${longDate(date)} de ${parts(date).year}`);

export type ItemLook = { icon: string; title: string; note: string };
export function itemLook(item: AgendaItem, { me, profile: { paydays } }: Nest): ItemLook {
  if (item.type === 'birthday') return { icon: 'torta', title: `Cumpleaños de ${item.birthday.name}`, note: 'Fecha especial, cada año' };
  if (item.type === 'payday') return { icon: 'maletin', title: 'Me pagan', note: me.income ? `${paydays.length > item.times ? 'Quincena, ' : ''}${formatMoney(payEach(me.income, paydays) * item.times)}` : 'Aún no has puesto tu ingreso' };
  if (item.type === 'bill') return { icon: item.bill.icon, title: item.bill.name, note: `${item.bill.personal ? 'De mis pagos' : 'Pago del hogar'}, ${formatMoney(item.bill.amount)}` };
  const { icon, title, kind, repeats, startsAt } = item.event;
  return { icon, title, note: kind === 'special' ? `Fecha especial, ${(REPEATS.find(([id]) => id === repeats)?.[1] ?? 'cada año').toLowerCase()}` : startsAt ? hourText(startsAt) : 'Todo el día' };
}

const withHour = ({ item }: Coming, text: string) => (item.type === 'event' && item.event.startsAt ? `${text}, ${hourText(item.event.startsAt)}` : text);
export const comingDate = (coming: Coming, now: IsoDate) => withHour(coming, fullDate(coming.date, now));
export const comingShort = (coming: Coming) => withHour(coming, `${shortDay(coming.date)} ${shortDate(coming.date)}`);
