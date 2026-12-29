import type { StreakGateway } from '../../application/ports';
import { done, fail, ok } from '../../domain/shared/result';
import type { Streak } from '../../domain/streak/streak';
import type { Supabase } from './client';
import { quiet, settle } from './request';

export function createStreakGateway(db: Supabase): StreakGateway {
  return {
    async visit() {
      const found = await settle<unknown>(db.rpc('visit'));
      if (!found.ok) return found;
      return found.value ? ok(found.value as Streak) : fail('unexpected');
    },
    async show(id, shown) {
      const changed = await settle<unknown>(db.rpc('show_decor', { p_id: id, p_shown: shown }));
      return !changed.ok ? changed : changed.value ? done : fail('not_found');
    },
    celebrate: (until) => quiet(db.rpc('cheer_decor', { p_until: until })),
    async nudge() {
      const sent = await settle<unknown>(db.rpc('nudge_partner'));
      return !sent.ok ? sent : sent.value ? done : fail('partner_silent');
    },
  };
}
