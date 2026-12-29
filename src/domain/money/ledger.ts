import { addDays, daysBetween, daysInMonth, isoDate, parts, sameMonth, shiftMonth, type IsoDate } from '../calendar/dates';
import { splitMonth, type Incomes, type MonthPlan, type Seat } from './split';

export type Source = 'shared' | 'own';
export type Movement = {
  id: string; ownerId: string | null; name: string; icon: string; amount: number;
  flow: 'in' | 'out'; source: Source; movedOn: IsoDate; billId: string | null; dueOn: IsoDate | null; goalId: string | null; household: boolean; toGoal: boolean; things: number | null;
};
export type MovementDraft = Omit<Movement, 'id' | 'ownerId' | 'household' | 'toGoal' | 'things'>;
export type Bill = { id: string; ownerId: string | null; name: string; icon: string; amount: number; dueDay: number; personal: boolean; main: boolean; createdOn: IsoDate };
export type BillDraft = Omit<Bill, 'id' | 'ownerId' | 'createdOn'>;
export type Balances = Record<Source, number> & { saving: number };
export type Ledger = { bills: Bill[]; movements: Movement[]; start: Balances; put: Record<string, number> };
export type Viewer = { userId: string; seat: Seat };
export type BillStatus = { dueOn: IsoDate; daysLeft: number; payment: Movement | null; urgent: boolean };

const URGENT_DAYS = 5;

export const belongsTo = (movement: Movement, source: Source, userId: string) =>
  movement.source === source && (source === 'shared' || movement.ownerId === userId);

export const sumFlow = (movements: Movement[], flow: Movement['flow']) => movements.reduce((total, m) => (m.flow === flow ? total + m.amount : total), 0);

export const NO_START: Balances = { shared: 0, saving: 0, own: 0 };

export function balances(plan: MonthPlan, incomes: Incomes, { movements, start }: Pick<Ledger, 'movements' | 'start'>, viewer: Viewer, date: IsoDate): Balances {
  const month = movements.filter((m) => sameMonth(m.movedOn, date)), shared = month.filter((m) => belongsTo(m, 'shared', viewer.userId)), own = month.filter((m) => belongsTo(m, 'own', viewer.userId));
  const net = (list: Movement[]) => sumFlow(list, 'in') - sumFlow(list, 'out'), toEggs = sumFlow(shared.filter((m) => m.toGoal), 'out');
  // Los aportes gastan primero lo separado para ahorrar; lo que pase de ahí sale de la plata del hogar.
  const saving = Math.max(0, start.saving + plan.savingAmount - toEggs), all = start.shared + start.saving + plan.homeAmount + plan.savingAmount + net(shared);
  return { shared: all - saving, saving, own: start.own + splitMonth(plan, incomes).share[viewer.seat] + net(own) };
}

const dueIn = (year: number, month: number, dueDay: number) => isoDate(year, month, Math.min(dueDay, daysInMonth(year, month)));

export function nextDue(dueDay: number, date: IsoDate): IsoDate {
  const { year, month } = parts(date), here = dueIn(year, month, dueDay), next = shiftMonth(year, month, 1);
  return here >= date ? here : dueIn(next.year, next.month, dueDay);
}

export function previousDue(dueDay: number, date: IsoDate): IsoDate {
  const { year, month } = parts(date), here = dueIn(year, month, dueDay), before = shiftMonth(year, month, -1);
  return here < date ? here : dueIn(before.year, before.month, dueDay);
}

// Se compara por mes y no por día exacto: así un pago hecho sigue valiendo aunque después cambien el día de vencimiento.
const paymentFor = (bill: Bill, movements: Movement[], dueOn: IsoDate) => movements.find((m) => m.billId === bill.id && m.dueOn !== null && sameMonth(m.dueOn, dueOn)) ?? null;

export function billStatus(bill: Bill, movements: Movement[], date: IsoDate): BillStatus {
  const before = previousDue(bill.dueDay, date), late = before >= bill.createdOn && !paymentFor(bill, movements, before);
  const dueOn = late ? before : nextDue(bill.dueDay, date), daysLeft = daysBetween(date, dueOn), payment = paymentFor(bill, movements, dueOn);
  return { dueOn, daysLeft, payment, urgent: !payment && daysLeft < URGENT_DAYS };
}

export function unpaidDues(bill: Bill, movements: Movement[], from: IsoDate, until: IsoDate): IsoDate[] {
  const dues: IsoDate[] = [];
  for (let due = previousDue(bill.dueDay, from); due <= until; due = nextDue(bill.dueDay, addDays(due, 1))) if (due >= bill.createdOn && !paymentFor(bill, movements, due)) dues.push(due);
  return dues;
}

export const toDraft = ({ name, icon, amount, flow, source, movedOn, billId, dueOn, goalId }: Movement): MovementDraft => ({ name, icon, amount, flow, source, movedOn, billId, dueOn, goalId });
