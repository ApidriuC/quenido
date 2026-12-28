import type { GoalGateway } from '../../application/ports';
import { isAccessory, type Goal } from '../../domain/goals/goals';
import { ok } from '../../domain/shared/result';
import type { Supabase } from './client';
import { addOnce, changeOne, everyRow, quiet } from './request';

type GoalRow = { id: string; name: string; target: number; saved: number; monthly: number; accessory: string; color: string };

const toGoal = (row: GoalRow): Goal => ({ ...row, accessory: isAccessory(row.accessory) ? row.accessory : 'nada' });

export function createGoalGateway(db: Supabase): GoalGateway {
  const edit: GoalGateway['edit'] = (id, changes) => changeOne(db.from('goals').update(changes).eq('id', id).select('id'));
  return {
    async load() {
      const found = await everyRow<GoalRow>((from, to) => db.from('goals').select('id, name, target, saved, monthly, accessory, color').order('created_at').order('id').range(from, to).overrideTypes<GoalRow[], { merge: false }>());
      return found.ok ? ok(found.value.map(toGoal)) : found;
    },
    add: (id, draft) => addOnce(db.from('goals').insert({ id, ...draft }), () => edit(id, draft)),
    edit,
    remove: (id) => quiet(db.from('goals').delete().eq('id', id)),
  };
}
