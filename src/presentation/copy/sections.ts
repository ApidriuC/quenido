import { awayText } from './calendar';

export type Section = { label: string; tone: string; d: string };

export const SECTIONS: Record<string, Section> = {
  home: { label: 'Inicio', tone: '#c2185b', d: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
  money: { label: 'Dinero', tone: '#2b50f0', d: 'M4 8h16v11H4zM4 8l11-4v4M15 13.5h2' },
  market: { label: 'Mercado', tone: '#0b8f6d', d: 'M2 4h3l2.5 11h10L20 7H6M7.7 19a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0zM14.7 19a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0z' },
  chores: { label: 'Oficios', tone: '#a8571a', d: 'M15.5 3l-3.5 8.5M7.5 11.5l8.5 3.4L14.5 21H4zM8.7 17l-1 4M12 17.8l-.6 3.2' },
  dates: { label: 'Fechas', tone: '#7a3fe0', d: 'M5 6h14v14H5zM5 11h14M9 4v4M15 4v4' },
  goals: { label: 'Metas', tone: '#e08a00', d: 'M12 3c4 0 7 6 7 10a7 7 0 0 1-14 0c0-4 3-10 7-10z' },
  notes: { label: 'Noticas', tone: '#d0216a', d: 'M5 4h14v10l-6 6H5zM19 14h-6v6' },
  nest: { label: 'Nido', tone: '#8f4a1f', d: 'M4 11c0 5.5 3.5 9 8 9s8-3.5 8-9c-5 2.5-11 2.5-16 0zM8.5 9.5C8 6 9.5 4 11 4s2.5 2 2 5.5M13.5 9.5C13.3 7 14.5 5.5 15.5 5.5s2.3 1.5 1.8 4' },
};

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
export const newNotes = (count: number) => counted(count, 'nueva', 'nuevas');
export const missingShort = (count: number) => `${count === 1 ? 'Falta' : 'Faltan'} ${count}`;

export const turnsShort = (count: number) => `${count === 1 ? 'Te toca' : 'Te tocan'} ${count}`;

export function sectionLabel(name: string, count: number): string {
  const { label } = SECTIONS[name]!, said = { market: missingShort, chores: turnsShort }[name] ?? newNotes;
  return count ? `${label}, ${said(count).toLowerCase()}` : label;
}

export type Glance = { bill: number | null; things: number; missing: number; chores: number; turns: number; plan: number | null; eggs: number; unread: number; today: number; streak: number | null; decor: number };
export const glances = ({ bill, things, missing, chores, turns, plan, eggs, unread, today, streak, decor }: Glance): Record<string, string> => ({
  home: 'Lo de hoy',
  money: bill === null ? 'Todo al día' : bill < 0 ? 'Pago vencido' : `Pago ${awayText(bill).toLowerCase()}`,
  market: !things ? 'Lista vacía' : missing ? missingShort(missing) : 'Todo listo',
  chores: !chores ? 'Sin oficios' : turns ? turnsShort(turns) : 'Al día',
  dates: plan === null ? 'Sin planes' : `Plan ${awayText(plan).toLowerCase()}`,
  goals: eggs ? counted(eggs, 'huevito', 'huevitos') : 'Sin huevitos',
  notes: unread ? newNotes(unread) : today ? `${today} de hoy` : 'Ninguna hoy',
  nest: streak ? `Racha de ${streak}` : streak === 0 ? 'Sin racha' : decor ? counted(decor, 'adorno', 'adornos') : 'Sin adornos',
});
