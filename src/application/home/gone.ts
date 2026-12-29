import type { Home } from './homeService';

export type Gone = ReadonlySet<string>;

export const staying = <T extends { id: string }>(rows: T[], gone: Gone) => (rows.some(({ id }) => gone.has(id)) ? rows.filter(({ id }) => !gone.has(id)) : rows);

export function withoutGone(home: Home, gone: Gone): Home {
  if (!gone.size) return home;
  const { events, goals, chores, market, ledger } = home;
  return {
    ...home, events: staying(events, gone), goals: staying(goals, gone), chores: staying(chores, gone), market: { ...market, things: staying(market.things, gone) },
    ledger: { ...ledger, bills: staying(ledger.bills, gone), movements: staying(ledger.movements, gone) },
  };
}
