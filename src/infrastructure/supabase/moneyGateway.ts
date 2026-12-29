import type { MoneyGateway } from '../../application/ports';
import { today } from '../../domain/calendar/dates';
import type { Balances, Bill, BillDraft, Movement, MovementDraft, Source } from '../../domain/money/ledger';
import { fail, ok } from '../../domain/shared/result';
import type { Supabase } from './client';
import { addOnce, changeOne, everyRow, quiet, settle } from './request';

type BillRow = { id: string; owner_id: string | null; name: string; icon: string; amount: number; due_day: number; personal: boolean; main: boolean; created_at: string };
type MovementRow = {
  id: string; owner_id: string | null; name: string; icon: string; amount: number; flow: 'in' | 'out'; source: Source;
  moved_on: string; bill_id: string | null; due_on: string | null; goal_id: string | null; household: boolean; to_goal: boolean; things: number | null;
};
type TotalsRow = Balances & { put: Record<string, number> };

const BILL = 'id, owner_id, name, icon, amount, due_day, personal, main, created_at';
const MOVEMENT = 'id, owner_id, name, icon, amount, flow, source, moved_on, bill_id, due_on, goal_id, household, to_goal, things';

const toBill = (row: BillRow): Bill => ({
  id: row.id, ownerId: row.owner_id, name: row.name, icon: row.icon, amount: row.amount,
  dueDay: row.due_day, personal: row.personal, main: row.main, createdOn: today(new Date(row.created_at)),
});
const toMovement = (row: MovementRow): Movement => ({
  id: row.id, ownerId: row.owner_id, name: row.name, icon: row.icon, amount: row.amount, flow: row.flow, source: row.source,
  movedOn: row.moved_on, billId: row.bill_id, dueOn: row.due_on, goalId: row.goal_id, household: row.household, toGoal: row.to_goal, things: row.things,
});
const fromBill = (d: BillDraft) => ({ name: d.name, icon: d.icon, amount: d.amount, due_day: d.dueDay, personal: d.personal, main: d.main });
const fromMovement = (d: MovementDraft) => ({ name: d.name, icon: d.icon, amount: d.amount, flow: d.flow, source: d.source, moved_on: d.movedOn });

export function createMoneyGateway(db: Supabase): MoneyGateway {
  const movements = (narrow: (query: ReturnType<typeof base>) => ReturnType<typeof base>) => everyRow<MovementRow>((from, to) =>
    narrow(base()).order('moved_on', { ascending: false }).order('created_at', { ascending: false }).order('id').range(from, to).overrideTypes<MovementRow[], { merge: false }>());
  const base = () => db.from('movements').select(MOVEMENT);
  const editMovement: MoneyGateway['editMovement'] = (id, draft) => changeOne(db.from('movements').update(fromMovement(draft)).eq('id', id).select('id'));
  const editBill: MoneyGateway['editBill'] = (id, draft) => changeOne(db.from('bills').update(fromBill(draft)).eq('id', id).select('id'));

  return {
    async load(since, month) {
      const [bills, moves, totals] = await Promise.all([
        everyRow<BillRow>((from, to) => db.from('bills').select(BILL).order('id').range(from, to).overrideTypes<BillRow[], { merge: false }>()),
        movements((query) => query.or(`moved_on.gte.${since},due_on.gte.${since}`)),
        settle(db.rpc('month_totals', { p_month: month }, { get: true }).single().overrideTypes<TotalsRow, { merge: false }>()),
      ]);
      if (!bills.ok) return bills;
      if (!moves.ok) return moves;
      if (!totals.ok) return totals;
      if (!totals.value) return fail('unexpected');
      const { put, ...start } = totals.value;
      return ok({ bills: bills.value.map(toBill), movements: moves.value.map(toMovement), start, put });
    },
    async movementsBetween(from, to) {
      const found = await movements((query) => query.gte('moved_on', from).lte('moved_on', to));
      return found.ok ? ok(found.value.map(toMovement)) : found;
    },
    addMovement: (id, draft) => addOnce(db.from('movements').insert({ id, ...fromMovement(draft), bill_id: draft.billId, due_on: draft.dueOn, goal_id: draft.goalId }), () => editMovement(id, draft)),
    editMovement,
    removeMovement: (id) => quiet(db.from('movements').delete().eq('id', id)),
    addBill: (id, draft) => addOnce(db.from('bills').insert({ id, ...fromBill(draft) }), () => editBill(id, draft)),
    editBill,
    removeBill: (id) => quiet(db.from('bills').delete().eq('id', id)),
  };
}
