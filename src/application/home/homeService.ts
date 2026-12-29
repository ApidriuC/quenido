import type { NestEvent } from '../../domain/calendar/events';
import type { Chore } from '../../domain/chores/chores';
import type { Goal } from '../../domain/goals/goals';
import type { Market } from '../../domain/market/market';
import type { Ledger } from '../../domain/money/ledger';
import type { Nest } from '../../domain/nest/nest';
import type { Note } from '../../domain/notes/notes';
import { fail, ok, type Result } from '../../domain/shared/result';
import type { Streak } from '../../domain/streak/streak';
import type { Clock, ConnectionGateway, KeyValueStore } from '../ports';

export type Home = { nest: Nest; ledger: Ledger; events: NestEvent[]; goals: Goal[]; notes: Note[]; market: Market; chores: Chore[]; streak: Streak };
type Loader<T> = { load: () => Promise<Result<T>> };
type Dependencies = {
  nest: { load: (userId: string) => Promise<Result<Nest>> }; money: Loader<Ledger>; calendar: Loader<NestEvent[]>; goals: Loader<Goal[]>; notes: Loader<Note[]>; market: Loader<Market>; chores: Loader<Chore[]>; streak: Loader<Streak>;
  store: KeyValueStore; version: string; connection: Pick<ConnectionGateway, 'on'>; clock: Clock;
};

export type Copy = { home: Home; at: number };
const KEY = 'quenido.home', LASTS = 7 * 86_400_000;

export function createHomeService({ nest: nests, money, calendar, goals: eggs, notes: papers, market: shop, chores: jobs, streak: visits, store, version, connection, clock }: Dependencies) {
  const forget = () => store.remove(KEY).catch(() => undefined);

  return {
    async load(userId: string): Promise<Result<Home>> {
      if (!connection.on()) return fail('offline');
      const [nest, ledger, events, goals, notes, market, chores, streak] = await Promise.all([nests.load(userId), money.load(), calendar.load(), eggs.load(), papers.load(), shop.load(), jobs.load(), visits.load()]);
      if (!nest.ok) return nest;
      if (!ledger.ok) return ledger;
      if (!events.ok) return events;
      if (!goals.ok) return goals;
      if (!notes.ok) return notes;
      if (!market.ok) return market;
      if (!chores.ok) return chores;
      return streak.ok ? ok({ nest: nest.value, ledger: ledger.value, events: events.value, goals: goals.value, notes: notes.value, market: market.value, chores: chores.value, streak: streak.value }) : streak;
    },
    // La copia solo sirve en la misma versión de la app, porque otra podría guardar los datos con otra forma.
    async last(userId: string): Promise<Copy | null> {
      try {
        const copy = JSON.parse((await store.read(KEY)) ?? 'null') as (Copy & { version: string; userId: string }) | null;
        if (copy && version && copy.version === version && copy.userId === userId && clock.now().getTime() - copy.at < LASTS) return { home: copy.home, at: copy.at };
      } catch { /* dañada: se borra abajo */ }
      await forget();
      return null;
    },
    async keep(userId: string, home: Home) {
      if (version) await store.write(KEY, JSON.stringify({ version, userId, at: clock.now().getTime(), home })).catch(forget);
    },
    forget,
  };
}

export type HomeService = ReturnType<typeof createHomeService>;
