import type { DecorId } from '../../domain/streak/streak';
import type { StreakGateway } from '../ports';

export function createStreakService({ streak }: { streak: StreakGateway }) {
  return {
    load: () => streak.visit(),
    show: (id: DecorId, shown: boolean) => streak.show(id, shown),
    celebrate: (until: string) => streak.celebrate(until),
    nudge: () => streak.nudge(),
  };
}

export type StreakService = ReturnType<typeof createStreakService>;
