import { isoDate, parts, sameMonth, shiftMonth, type IsoDate } from '../calendar/dates';
import { nestIncomes, type Nest } from '../nest/nest';
import { balances, belongsTo, billStatus, sumFlow, type Balances, type Bill, type BillStatus, type Ledger, type Movement, type MovementDraft, type Source } from './ledger';
import { splitMonth, type MonthSplit } from './split';

export type Purse = { left: number; base: number; carried: number; extra: number; due: number; free: number };
export type BillState = Bill & BillStatus & { thisMonth: boolean };
export type Overview = { split: MonthSplit; purses: Record<Source, Purse>; saving: number; bills: BillState[]; pending: BillState[] };

export function overview(nest: Nest, ledger: Ledger, date: IsoDate): Overview {
  const { bills, movements, start } = ledger, { me, plan } = nest, incomes = nestIncomes(nest), split = splitMonth(plan, incomes), left = balances(plan, incomes, ledger, me, date);
  const states = bills.map((bill): BillState => {
    const status = billStatus(bill, movements, date);
    return { ...bill, ...status, thisMonth: status.dueOn <= date || sameMonth(status.dueOn, date) };
  }).sort((a, b) => a.dueOn.localeCompare(b.dueOn) || Number(b.main) - Number(a.main) || a.name.localeCompare(b.name));
  const pending = states.filter((bill) => !bill.payment);
  const purse = (source: Source, base: number): Purse => {
    const extra = sumFlow(movements.filter((m) => belongsTo(m, source, me.userId) && sameMonth(m.movedOn, date)), 'in');
    // Solo cuenta lo que vence este mes: lo del siguiente sale de la plata del mes siguiente.
    const due = pending.filter((bill) => bill.thisMonth && bill.personal === (source === 'own')).reduce((total, bill) => total + bill.amount, 0);
    return { left: left[source], base, carried: start[source], extra, due, free: left[source] - due };
  };
  return { split, purses: { shared: purse('shared', plan.homeAmount), own: purse('own', split.share[me.seat]) }, saving: left.saving, bills: states, pending };
}

export function leftAfter(nest: Nest, { movements, start }: Pick<Ledger, 'movements' | 'start'>, date: IsoDate, draft: MovementDraft, replaced: string): Balances {
  const old = movements.find((m) => m.id === replaced), next: Movement = { ...draft, id: replaced, ownerId: nest.me.userId, household: false, things: null, toGoal: old?.toGoal ?? draft.goalId !== null };
  return balances(nest.plan, nestIncomes(nest), { start, movements: [...movements.filter((m) => m !== old), next] }, nest.me, date);
}

export function urgentFirst(bills: BillState[]): BillState[] {
  const late = bills.filter((bill) => bill.daysLeft < 0), rest = bills.filter((bill) => bill.daysLeft >= 0);
  return [...late, ...rest.filter((bill) => bill.main), ...rest.filter((bill) => !bill.main)];
}

export const newestFirst = (movements: Movement[]) => [...movements].sort((a, b) => b.movedOn.localeCompare(a.movedOn));

export function monthPage(movements: Movement[], source: Source, userId: string, year: number, month: number) {
  const mine = newestFirst(movements.filter((m) => belongsTo(m, source, userId))), last = shiftMonth(year, month, -1);
  const list = mine.filter((m) => sameMonth(m.movedOn, isoDate(year, month, 1))), before = mine.filter((m) => sameMonth(m.movedOn, isoDate(last.year, last.month, 1)));
  const spent = sumFlow(list, 'out'), days = [...new Set(list.map((m) => m.movedOn))];
  return {
    spent, extra: sumFlow(list, 'in'), change: list.length && before.length ? spent - sumFlow(before, 'out') : null,
    days: days.map((date) => ({ date, items: list.filter((m) => m.movedOn === date) })),
  };
}

export const monthOf = (date: IsoDate) => { const { year, month } = parts(date); return { year, month }; };
