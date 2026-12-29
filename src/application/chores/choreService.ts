import { today } from '../../domain/calendar/dates';
import { checkChore, passTurn, planChore, type Chore, type ChoreDraft, type Couple } from '../../domain/chores/chores';
import { verdict, type Result } from '../../domain/shared/result';
import type { ChoreGateway, Clock, IdMaker } from '../ports';

type Dependencies = { chores: ChoreGateway; ids: IdMaker; clock: Clock };

export function createChoreService({ chores, ids, clock }: Dependencies) {
  const now = () => today(clock.now());
  return {
    newId: () => ids.next(),
    load: () => chores.load(),
    async save(id: string, draft: ChoreDraft, old: Chore | null, couple: Couple): Promise<Result> {
      const valid = verdict(checkChore(draft));
      if (!valid.ok) return valid;
      const plan = planChore(draft, old, now(), couple);
      return old ? chores.edit(id, plan) : chores.add(id, plan);
    },
    mark: (id: string, done: boolean) => chores.mark(id, done ? now() : null),
    pass: (chore: Chore, couple: Couple) => chores.pass(chore.id, passTurn(chore, now(), couple)),
    thank: (id: string) => chores.thank(id),
    remove: (id: string) => chores.remove(id),
  };
}

export type ChoreService = ReturnType<typeof createChoreService>;
