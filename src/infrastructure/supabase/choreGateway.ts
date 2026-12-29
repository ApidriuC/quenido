import type { ChoreGateway } from '../../application/ports';
import type { Chore, ChorePlan, TurnChange } from '../../domain/chores/chores';
import { ok } from '../../domain/shared/result';
import type { Supabase } from './client';
import { addOnce, changeOne, everyRow, quiet } from './request';

type ChoreRow = { id: string; name: string; icon: string; days: number; rotates: boolean; who: string | null; starts_on: string; starts_at: string | null; lent_on: string | null; done_on: string | null; done_by: string | null; thanked: boolean };

const COLUMNS = 'id, name, icon, days, rotates, who, starts_on, starts_at, lent_on, done_on, done_by, thanked', WEEK = [0, 1, 2, 3, 4, 5, 6];

// En el servidor los días van en un solo número: cada bit es un día, desde el lunes.
const toChore = ({ days, starts_on, starts_at, lent_on, done_on, done_by, ...rest }: ChoreRow): Chore => ({
  ...rest, days: WEEK.filter((day) => (days >> day) & 1), startsOn: starts_on, startsAt: starts_at?.slice(0, 5) ?? null, lentOn: lent_on, doneOn: done_on, doneBy: done_by,
});
const toTurn = ({ who, startsOn, lentOn }: TurnChange) => ({ ...(who !== undefined && { who }), ...(startsOn !== undefined && { starts_on: startsOn }), ...(lentOn !== undefined && { lent_on: lentOn }) });
const toRow = ({ name, icon, days, rotates, startsAt, ...turn }: ChorePlan) => ({ name, icon, rotates, starts_at: startsAt, days: days.reduce((sum, day) => sum | (1 << day), 0), ...toTurn(turn) });

export function createChoreGateway(db: Supabase): ChoreGateway {
  const change = (id: string, changes: object) => changeOne(db.from('chores').update(changes).eq('id', id).select('id'));
  return {
    async load() {
      const found = await everyRow<ChoreRow>((from, to) => db.from('chores').select(COLUMNS).order('created_at').order('id').range(from, to).overrideTypes<ChoreRow[], { merge: false }>());
      return found.ok ? ok(found.value.map(toChore)) : found;
    },
    add: (id, plan) => addOnce(db.from('chores').insert({ id, ...toRow(plan) }), () => change(id, toRow(plan))),
    edit: (id, plan) => change(id, toRow(plan)),
    mark: (id, on) => change(id, { done_on: on }),
    pass: (id, turn) => change(id, toTurn(turn)),
    thank: (id) => change(id, { thanked: true }),
    remove: (id) => quiet(db.from('chores').delete().eq('id', id)),
  };
}
