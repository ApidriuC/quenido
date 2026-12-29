import { addDays, parts, weekdayName, type IsoDate } from '../../domain/calendar/dates';
import { myPending, theirPending, type Chore, type Job } from '../../domain/chores/chores';
import type { Member, Nest } from '../../domain/nest/nest';
import { hourText, shortDay } from './calendar';
import { turnsShort } from './sections';
import { listed } from './words';

const WORK = '0,1,2,3,4', REST = '5,6', ALL = '0,1,2,3,4,5,6';
export const DAY_SETS: [string, string][] = [[ALL, 'Todos los días'], [WORK, 'De lunes a viernes'], [REST, 'Fines de semana']];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const daysText = (days: number[]) => DAY_SETS.find(([set]) => set === days.join())?.[1] ?? capital(listed(days.map(weekdayName)));
export const dayText = (date: IsoDate, now: IsoDate) => (date === addDays(now, 1) ? 'Mañana' : `${shortDay(date)} ${parts(date).day}`);

export function jobText({ chore: { startsAt, thanked, doneBy }, mine, done }: Job, partner: Member | null): string {
  const name = partner?.bird.name;
  if (done) return mine ? `Lo hiciste tú${thanked && name ? `. ¡${name} te dio las gracias!` : ''}` : name && doneBy === partner.userId ? `Lo hizo ${name}` : 'Ya está hecho';
  return `${!name ? 'Para hoy' : mine ? 'Te toca a ti' : `Le toca a ${name}`}${startsAt ? `, ${hourText(startsAt)}` : ''}`;
}

export function ruleText({ days, rotates, who, startsAt }: Chore, { me, partner }: Pick<Nest, 'me' | 'partner'>): string {
  const turn = !partner ? '' : rotates ? ', se turnan' : `, siempre ${who === me.userId ? 'tú' : partner.bird.name}`;
  return `${daysText(days)}${startsAt ? `, ${hourText(startsAt)}` : ''}${turn}`;
}

const jobsText = (count: number) => `${turnsShort(count).toLowerCase()} ${count === 1 ? 'oficio' : 'oficios'}`;
export function headline(jobs: Job[], partner: Member | null): { title: string; note: string } {
  const mine = myPending(jobs).length, left = theirPending(jobs).length, name = partner?.bird.name, theirs = jobs.some((job) => !job.mine);
  const title = mine ? `Hoy ${jobsText(mine)}` : jobs.some((job) => job.mine) ? '¡Terminaste lo de hoy!' : jobs.length ? 'Hoy no te toca nada' : 'Hoy no hay oficios';
  if (!jobs.length) return { title, note: 'Día para descansar.' };
  if (!name) return { title, note: mine ? 'Uno por uno, sin afán.' : 'La casa quedó al día.' };
  if (!mine && !left) return { title, note: 'Entre los dos, la casa quedó al día.' };
  return { title, note: left ? `A ${name} le ${left === 1 ? 'falta 1' : `faltan ${left}`}.` : theirs ? `${name} ya terminó.` : `A ${name} hoy no le toca nada.` };
}
