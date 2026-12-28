import { checkGoal, goalChanges, type Goal, type GoalDraft } from '../../domain/goals/goals';
import { cleanLabel } from '../../domain/shared/label';
import { done, verdict, type Result } from '../../domain/shared/result';
import type { GoalGateway, IdMaker } from '../ports';

export function createGoalService({ goals, ids }: { goals: GoalGateway; ids: IdMaker }) {
  return {
    newId: () => ids.next(),
    load: () => goals.load(),
    async save(id: string, draft: GoalDraft, old: Goal | null): Promise<Result> {
      const valid = verdict(checkGoal(draft));
      if (!valid.ok) return valid;
      const clean = { ...draft, name: cleanLabel(draft.name) };
      if (!old) return goals.add(id, clean);
      const changes = goalChanges(old, clean);
      return Object.keys(changes).length ? goals.edit(id, changes) : done;
    },
    remove: (id: string) => goals.remove(id),
  };
}

export type GoalService = ReturnType<typeof createGoalService>;
