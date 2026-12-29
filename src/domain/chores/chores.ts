import { cleanText } from '../account/credentials';
import { addDays, daysBetween, weekday, type IsoDate } from '../calendar/dates';
import type { Nest } from '../nest/nest';
import { PATTERNS } from '../shared/patterns';
import type { Issues } from '../shared/result';

export const MAX_CHORE = 40, MAX_CHORES = 60, WEEK_AHEAD = 6;

export type ChoreDraft = { name: string; icon: string; days: number[]; rotates: boolean; who: string | null; startsAt: string | null };
export type ChorePlan = ChoreDraft & { startsOn: IsoDate };
export type Chore = ChorePlan & { id: string; lentOn: IsoDate | null; doneOn: IsoDate | null; doneBy: string | null; thanked: boolean };
export type TurnChange = Partial<Pick<Chore, 'who' | 'startsOn' | 'lentOn'>>;
export type Job = { chore: Chore; mine: boolean; done: boolean };
export type Couple = Pick<Nest, 'me' | 'partner'>;

const USUAL: [string, string][] = [
  ['Cocinar', 'olla'], ['Lavar los platos', 'platos'], ['Sacar la basura', 'basura'], ['Lavar la ropa', 'lavadora'], ['Tender la cama', 'cama'],
  ['Barrer y trapear', 'escoba'], ['Lavar el baño', 'bano'], ['Planchar', 'plancha'], ['Pasear la mascota', 'mascota'], ['Regar las matas', 'mata'],
];
export const usualChores = (chores: Pick<Chore, 'name'>[]) => USUAL.filter(([usual]) => !chores.some(({ name }) => name === usual));

const isDue = ({ days, startsOn }: Pick<Chore, 'days' | 'startsOn'>, date: IsoDate) => date >= startsOn && days.includes(weekday(date));

function timesBetween({ days, startsOn }: Pick<Chore, 'days' | 'startsOn'>, until: IsoDate): number {
  const length = Math.max(0, daysBetween(startsOn, until)), rest = length % 7;
  return Math.floor(length / 7) * days.length + Array.from({ length: rest }, (_, i) => weekday(addDays(until, -1 - i))).filter((day) => days.includes(day)).length;
}

// El servidor hace esta misma cuenta para saber a quién avisarle: si cambia una, cambia la otra.
export function turnOf(chore: Pick<Chore, 'days' | 'startsOn' | 'rotates' | 'who' | 'lentOn'>, date: IsoDate, { me, partner }: Couple): string {
  if (!partner) return me.userId;
  const pair = me.seat < partner.seat ? [me.userId, partner.userId] : [partner.userId, me.userId];
  const first = pair.find((id) => id === chore.who) ?? pair[0]!, other = pair.find((id) => id !== first)!;
  return (chore.rotates ? timesBetween(chore, date) % 2 === 1 : chore.lentOn === date) ? other : first;
}

export function todayJobs(chores: Chore[], date: IsoDate, couple: Couple): Job[] {
  const jobs = chores.filter((chore) => chore.doneOn === date || isDue(chore, date)).map((chore): Job => {
    const done = chore.doneOn === date;
    return { chore, done, mine: (done ? chore.doneBy : turnOf(chore, date, couple)) === couple.me.userId };
  });
  const place = ({ chore, done }: Job) => `${Number(done)}${chore.startsAt ?? '99'}`;
  return jobs.sort((a, b) => place(a).localeCompare(place(b)));
}

export const myPending = (jobs: Job[]) => jobs.filter(({ mine, done }) => mine && !done);
export const theirPending = (jobs: Job[]) => jobs.filter(({ mine, done }) => !mine && !done);

export type ChoreDay = { date: IsoDate; mine: Chore[]; theirs: Chore[] };
export function comingDays(chores: Chore[], from: IsoDate, couple: Couple): ChoreDay[] {
  return Array.from({ length: WEEK_AHEAD }, (_, i) => addDays(from, i + 1)).map((date) => {
    const due = chores.filter((chore) => isDue(chore, date)), isMine = (chore: Chore) => turnOf(chore, date, couple) === couple.me.userId;
    return { date, mine: due.filter(isMine), theirs: due.filter((chore) => !isMine(chore)) };
  });
}

// En los que se turnan, el turno se cambia de hoy en adelante. En los fijos solo se presta por hoy.
export function passTurn(chore: Chore, date: IsoDate, couple: Couple): TurnChange {
  if (!chore.rotates) return { lentOn: chore.lentOn === date ? null : date };
  const now = turnOf(chore, date, couple);
  return { who: [couple.me, couple.partner].find((member) => member && member.userId !== now)?.userId ?? now, startsOn: date };
}

const nextStart = (chore: Chore | null, date: IsoDate) => (chore?.doneOn === date ? addDays(date, 1) : date);

export const newChore = ({ me }: Couple): ChoreDraft => ({ name: '', icon: 'escoba', days: [], rotates: true, who: me.userId, startsAt: null });

export function draftOf(chore: Chore, date: IsoDate, couple: Couple): ChoreDraft {
  const { name, icon, days, rotates, startsAt } = chore, from = nextStart(chore, date);
  const next = Array.from({ length: 7 }, (_, i) => addDays(from, i)).find((day) => isDue(chore, day)) ?? from;
  return { name, icon, days, rotates, startsAt, who: turnOf(rotates ? chore : { ...chore, lentOn: null }, next, couple) };
}

export const cleanChore = (draft: ChoreDraft): ChoreDraft => {
  const name = cleanText(draft.name, MAX_CHORE);
  return { ...draft, name: name.charAt(0).toUpperCase() + name.slice(1), days: [...new Set(draft.days)].filter((day) => day >= 0 && day < 7).sort((a, b) => a - b) };
};

// Corregir el nombre o la hora no mueve los turnos: solo vuelven a empezar si cambian los días o a quién le toca.
export function planChore(draft: ChoreDraft, old: Chore | null, date: IsoDate, couple: Couple): ChorePlan {
  const clean = cleanChore(draft), before = old && draftOf(old, date, couple);
  const same = before && before.rotates === clean.rotates && before.who === clean.who && before.days.join() === clean.days.join();
  return old && same ? { ...clean, who: old.who, startsOn: old.startsOn } : { ...clean, startsOn: nextStart(old, date) };
}

export function checkChore(draft: ChoreDraft): Issues {
  const { name, days, startsAt } = cleanChore(draft);
  return { name: !name ? 'chore_required' : PATTERNS.label.test(name) ? null : 'label_invalid', days: days.length ? null : 'days_required', startsAt: startsAt === null || PATTERNS.time.test(startsAt) ? null : 'time_invalid' };
}
