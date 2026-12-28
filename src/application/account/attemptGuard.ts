import { done, fail, type Result } from '../../domain/shared/result';
import type { Clock, KeyValueStore } from '../ports';

export type GuardedAction = 'sign_in' | 'verify_code' | 'send_email' | 'join_nest';

const FREE_TRIES = 5;
const WAITS = [30, 60, 300, 900].map((seconds) => seconds * 1000);
const FORGET_AFTER = 3_600_000;
const KEY = 'quenido.attempts';

type Entry = { fails: number; until: number; last: number };
type Log = Partial<Record<GuardedAction, Entry>>;

export function createAttemptGuard(store: KeyValueStore, clock: Clock) {
  const load = async (): Promise<Log> => {
    try { return JSON.parse((await store.read(KEY)) ?? '{}') as Log; } catch { return {}; }
  };
  const save = (log: Log) => store.write(KEY, JSON.stringify(log)).catch(() => undefined);

  return {
    async check(action: GuardedAction): Promise<Result> {
      const until = (await load())[action]?.until ?? 0;
      return until > clock.now().getTime() ? fail('too_many_attempts', until) : done;
    },
    async failed(action: GuardedAction) {
      const log = await load(), now = clock.now().getTime(), old = log[action];
      const fails = old && now - old.last < FORGET_AFTER ? old.fails + 1 : 1;
      const wait = fails < FREE_TRIES ? 0 : WAITS[Math.min(fails - FREE_TRIES, WAITS.length - 1)]!;
      await save({ ...log, [action]: { fails, until: now + wait, last: now } });
    },
    async pause(action: GuardedAction, ms: number) {
      const now = clock.now().getTime();
      await save({ ...(await load()), [action]: { fails: 0, until: now + ms, last: now } });
    },
    async passed(action: GuardedAction) {
      const { [action]: _, ...rest } = await load();
      await save(rest);
    },
  };
}

export type AttemptGuard = ReturnType<typeof createAttemptGuard>;
