import { yearly } from '../calendar/agenda';
import { addDays, daysInMonth, isoDate, parts, shiftMonth, type IsoDate } from '../calendar/dates';
import type { NestEvent } from '../calendar/events';
import { occurrences, type Recurring } from '../calendar/recurrence';
import { hoursBefore, type Moment } from '../calendar/time';
import { myPending, todayJobs, type Chore } from '../chores/chores';
import { suggestedNow, type Goal } from '../goals/goals';
import { unpaidDues, type Ledger } from '../money/ledger';
import type { Nest } from '../nest/nest';

export const REMINDER_GROUPS = ['bills', 'dates', 'goals', 'notes', 'chores', 'streak'] as const;
export type ReminderGroup = (typeof REMINDER_GROUPS)[number];
export type ReminderChoices = Record<ReminderGroup, boolean>;
// Estos los crea el servidor. El celular solo guarda si los quiere.
export type LiveChoices = Pick<ReminderChoices, 'notes' | 'chores' | 'streak'>;

export type BillReminder = Moment & { group: 'bills'; daysLeft: number; personal: boolean; names: string[] };
export type DateReminder = Moment & { group: 'dates'; about: 'plan' | 'special' | 'anniversary' | 'birthday'; lead: 'week' | 'day' | 'hours' | 'today'; title: string; startsAt: string | null };
export type GoalReminder = Moment & { group: 'goals'; names: string[] };
export type ChoreReminder = Moment & { group: 'chores'; names: string[] };
export type Reminder = BillReminder | DateReminder | GoalReminder | ChoreReminder;
export type ReminderSource = { nest: Pick<Nest, 'me' | 'partner'>; ledger: Pick<Ledger, 'bills' | 'movements' | 'put'>; events: NestEvent[]; goals: Goal[]; chores: Chore[] };

const MORNING = '08:00', BILL_DAYS = [3, 0, -1], WEEK = 7, GOAL_DAYS = 3, DAYS_AHEAD = 120;
// El iPhone guarda máximo 64 avisos por app y descarta los demás.
const MOST = 60;

export const isReminderGroup = (value: unknown): value is ReminderGroup => REMINDER_GROUPS.includes(value as ReminderGroup);
const order = ({ date, time }: Moment) => `${date} ${time}`;

function billReminders({ ledger: { bills, movements } }: ReminderSource, from: IsoDate, until: IsoDate): BillReminder[] {
  const found = new Map<string, BillReminder>();
  for (const { bill, due } of bills.flatMap((bill) => unpaidDues(bill, movements, from, addDays(until, WEEK)).map((due) => ({ bill, due })))) {
    for (const daysLeft of BILL_DAYS) {
      const date = addDays(due, -daysLeft), key = `${date} ${daysLeft} ${bill.personal}`, same = found.get(key);
      if (same) same.names.push(bill.name);
      else found.set(key, { group: 'bills', date, time: MORNING, daysLeft, personal: bill.personal, names: [bill.name] });
    }
  }
  return [...found.values()];
}

function dateReminders({ nest: { partner }, events }: ReminderSource, from: IsoDate, until: IsoDate): DateReminder[] {
  const daysOf = (event: Recurring) => occurrences(event, from, addDays(until, WEEK));
  const allDay = (event: Recurring, title: string, about: DateReminder['about']) => daysOf(event).flatMap((day): DateReminder[] => {
    const base = { group: 'dates', about, title, startsAt: null, time: MORNING } as const, today: DateReminder = { ...base, lead: 'today', date: day };
    if (about === 'plan') return [{ ...base, lead: 'day', date: addDays(day, -1) }, today];
    return event.repeats === 'week' ? [today] : [{ ...base, lead: 'week', date: addDays(day, -WEEK) }, today];
  });
  const timed = (event: Recurring, title: string, startsAt: string) => daysOf(event).flatMap((date): DateReminder[] => {
    const base = { group: 'dates', about: 'plan', title, startsAt } as const, start = { date, time: startsAt };
    return [{ ...base, lead: 'day', ...hoursBefore(start, 24) }, { ...base, lead: 'hours', ...hoursBefore(start, 2) }];
  });
  return [
    ...events.flatMap((event) => (event.startsAt ? timed(event, event.title, event.startsAt) : allDay(event, event.title, event.anniversary ? 'anniversary' : event.kind))),
    ...(partner?.birthday ? allDay(yearly({ who: partner.userId, name: partner.bird.name, day: partner.birthday }), partner.bird.name, 'birthday') : []),
  ];
}

function goalReminders({ ledger: { put }, goals }: ReminderSource, from: IsoDate): GoalReminder[] {
  const now = parts(from), months = Math.ceil(DAYS_AHEAD / 28) + 1;
  return Array.from({ length: months }, (_, i) => shiftMonth(now.year, now.month, i)).flatMap(({ year, month }, i): GoalReminder[] => {
    const names = goals.filter((goal) => suggestedNow(goal, i ? 0 : put[goal.id] ?? 0) > 0).map(({ name }) => name);
    return names.length ? [{ group: 'goals', date: isoDate(year, month, daysInMonth(year, month) - GOAL_DAYS), time: MORNING, names }] : [];
  });
}

function choreReminders({ nest, chores }: ReminderSource, from: IsoDate): ChoreReminder[] {
  return Array.from({ length: WEEK }, (_, i) => addDays(from, i)).flatMap((date) => {
    const found = new Map<string, ChoreReminder>();
    for (const { chore: { name, startsAt } } of myPending(todayJobs(chores, date, nest))) {
      if (!startsAt) continue;
      const same = found.get(startsAt);
      if (same) same.names.push(name); else found.set(startsAt, { group: 'chores', date, time: startsAt, names: [name] });
    }
    return [...found.values()];
  });
}

export function remindersFor(source: ReminderSource, choices: ReminderChoices, now: Moment): Reminder[] {
  const until = addDays(now.date, DAYS_AHEAD);
  const all: Reminder[] = [
    ...(choices.bills ? billReminders(source, now.date, until) : []),
    ...(choices.dates ? dateReminders(source, now.date, until) : []),
    ...(choices.goals ? goalReminders(source, now.date) : []),
  ];
  const ahead = (list: Reminder[]) => list.filter((reminder) => reminder.date <= until && order(reminder) > order(now)).sort((a, b) => order(a).localeCompare(order(b)));
  // Los oficios no gastan cupo, porque el celular no los guarda.
  return ahead([...ahead(all).slice(0, MOST), ...(choices.chores ? choreReminders(source, now.date) : [])]);
}
