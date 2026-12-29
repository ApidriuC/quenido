import { addDays, daysBetween, isoDate, parts, sameMonth, shiftMonth, type IsoDate } from '../calendar/dates';

export const RESTS = 2, WEEK = 7;
const REMEMBERED = 14;

export type DecorBy = 'streak' | 'bills' | 'eggs';
export const DECOR = [
  { id: 'flores', by: 'streak', goal: 3 }, { id: 'luces', by: 'streak', goal: 7 }, { id: 'globo', by: 'bills', goal: 10 }, { id: 'buzon', by: 'streak', goal: 15 },
  { id: 'banderines', by: 'bills', goal: 20 }, { id: 'casita', by: 'eggs', goal: 1 }, { id: 'arcoiris', by: 'streak', goal: 50 }, { id: 'coronas', by: 'eggs', goal: 3 },
] as const satisfies { id: string; by: DecorBy; goal: number }[];
export type DecorId = (typeof DECOR)[number]['id'];

export type Prize = { id: DecorId; at: string; shown: boolean; fresh: boolean };
export type Run = { days: number; best: number; lastOn: IsoDate | null; came: IsoDate[]; rests: IsoDate[] };
export type Streak = Run & { on: IsoDate; theirs: boolean; nudged: boolean; bills: number; eggs: number; prizes: Prize[] };

export const NO_RUN: Run = { days: 0, best: 0, lastOn: null, came: [], rests: [] };

// Los días perdidos que alcanzan a cubrir los descansos de cada mes, o null si la racha ya se apagó.
function covered({ lastOn, rests }: Run, on: IsoDate): IsoDate[] | null {
  const gap = lastOn ? Math.max(0, daysBetween(lastOn, on) - 1) : Infinity;
  if (!lastOn || gap > RESTS * 2) return null;
  const missed = Array.from({ length: gap }, (_, i) => addDays(lastOn, i + 1)), used = [...rests, ...missed];
  return missed.every((day) => used.filter((other) => sameMonth(other, day)).length <= RESTS) ? missed : null;
}

// El servidor hace esta misma cuenta: si cambia una, cambia la otra.
export function meet(run: Run, on: IsoDate): Run {
  if (run.lastOn && run.lastOn >= on) return run;
  const missed = covered(run, on), days = missed ? run.days + 1 : 1, now = parts(on), before = shiftMonth(now.year, now.month, -1), since = isoDate(before.year, before.month, 1);
  return { days, best: Math.max(run.best, days), lastOn: on, came: [...run.came, on].filter((day) => day > addDays(on, -REMEMBERED)), rests: [...run.rests, ...(missed ?? [])].filter((day) => day >= since) };
}

export type DayMark = 'both' | 'rest' | 'missed' | 'waiting';
export type StreakView = { days: number; together: boolean; rested: number; restsLeft: number; week: { date: IsoDate; mark: DayMark }[] };

export function viewStreak(streak: Streak): StreakView {
  const { on, came, rests } = streak, missed = covered(streak, on), resting = new Set([...rests, ...(missed ?? [])]);
  const markOf = (date: IsoDate): DayMark => (came.includes(date) ? 'both' : resting.has(date) ? 'rest' : date === on ? 'waiting' : 'missed');
  return {
    days: missed ? streak.days : 0, together: streak.lastOn === on, rested: missed?.length ?? 0, restsLeft: RESTS - [...resting].filter((day) => sameMonth(day, on)).length,
    week: Array.from({ length: WEEK }, (_, i) => addDays(on, i + 1 - WEEK)).map((date) => ({ date, mark: markOf(date) })),
  };
}

export type Decor = { id: DecorId; by: DecorBy; goal: number; have: number; won: boolean; shown: boolean };

export function decorOf(streak: Streak): Decor[] {
  const have = { streak: viewStreak(streak).days, bills: streak.bills, eggs: streak.eggs };
  return DECOR.map(({ id, by, goal }) => {
    const prize = streak.prizes.find((one) => one.id === id);
    return { id, by, goal, have: Math.min(goal, have[by]), won: prize !== undefined, shown: prize?.shown ?? false };
  });
}

export const shownDecor = (streak: Streak): DecorId[] => streak.prizes.filter(({ shown }) => shown).map(({ id }) => id);
export const nextDecor = (decor: Decor[]): Decor | null => decor.filter(({ won }) => !won).sort((a, b) => b.have / b.goal - a.have / a.goal)[0] ?? null;
export const freshPrizes = ({ prizes }: Streak): Prize[] => prizes.filter(({ fresh }) => fresh);

export const earned = ({ best, bills, eggs }: Pick<Streak, 'best' | 'bills' | 'eggs'>): DecorId[] => DECOR.filter(({ by, goal }) => ({ streak: best, bills, eggs })[by] >= goal).map(({ id }) => id);
