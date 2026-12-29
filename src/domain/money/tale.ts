import { isoDate, sameMonth, shiftMonth } from '../calendar/dates';
import { sumFlow, type Movement } from './ledger';

const KINDS = {
  market: ['mercado'], home: ['casa'], bills: ['luz', 'agua', 'gas', 'internet', 'celular', 'tv'], outings: ['cena', 'cine', 'cafe', 'globo', 'juego', 'musica'],
  rides: ['carro', 'moto', 'bus'], trips: ['avion', 'playa'], health: ['salud', 'diente', 'gym'], gifts: ['regalo', 'corazon', 'torta', 'flor', 'anillo', 'navidad'],
  clothes: ['ropa'], pets: ['mascota'], study: ['estudio'],
};
export type SpentOn = keyof typeof KINDS | 'other' | 'rest';
export type Pile = { on: SpentOn; amount: number };
export type Growth = { goalId: string | null; name: string; amount: number };
export type Tale = {
  year: number; month: number; spent: number; count: number; piles: Pile[]; saved: number; eggs: Growth[];
  before: { spent: number; saved: number; changes: Pile[] } | null;
};

const MOST_PILES = 4, MOST_CHANGES = 3, MOST_COINS = 14;

const kindOf = ({ icon, things }: Movement): SpentOn => (things !== null ? 'market' : (Object.keys(KINDS) as (keyof typeof KINDS)[]).find((kind) => KINDS[kind].includes(icon)) ?? 'other');

// Solo lo que ven los dos: así a cada uno le sale el mismo resumen y lo propio sigue privado.
const isOurs = ({ source, household }: Movement) => source === 'shared' || household;

function sums<K>(movements: Movement[], keyOf: (movement: Movement) => K): [K, number][] {
  const found = new Map<K, number>();
  for (const m of movements) found.set(keyOf(m), (found.get(keyOf(m)) ?? 0) + m.amount);
  return [...found].sort(([, a], [, b]) => b - a);
}

function topPiles(spent: Movement[]): Pile[] {
  const piles = sums(spent, kindOf).map(([on, amount]): Pile => ({ on, amount }));
  if (piles.length <= MOST_PILES) return piles;
  const top = piles.filter(({ on }) => on !== 'other').slice(0, MOST_PILES - 1), shown = top.reduce((total, { amount }) => total + amount, 0);
  return [...top, { on: 'rest', amount: sumFlow(spent, 'out') - shown }];
}

function changesOf(now: Movement[], old: Movement[]): Pile[] {
  const before = new Map(sums(old, kindOf)), after = new Map(sums(now, kindOf));
  return [...new Set([...after.keys(), ...before.keys()])].map((on): Pile => ({ on, amount: (after.get(on) ?? 0) - (before.get(on) ?? 0) }))
    .filter(({ amount }) => amount !== 0).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, MOST_CHANGES);
}

export function monthTale(movements: Movement[], year: number, month: number): Tale | null {
  const last = shiftMonth(year, month, -1), out = movements.filter((m) => m.flow === 'out' && isOurs(m));
  const within = (at: { year: number; month: number }) => {
    const list = out.filter((m) => sameMonth(m.movedOn, isoDate(at.year, at.month, 1)));
    return { spent: list.filter((m) => !m.toGoal), saved: list.filter((m) => m.toGoal), any: list.length > 0 };
  };
  const now = within({ year, month }), old = within(last);
  if (!now.any) return null;
  const eggs = sums(now.saved, (m) => m.goalId ?? m.name).map(([key, amount]): Growth => {
    const { goalId, name } = now.saved.find((m) => (m.goalId ?? m.name) === key)!;
    return { goalId, name, amount };
  });
  return {
    year, month, spent: sumFlow(now.spent, 'out'), count: now.spent.length, piles: topPiles(now.spent), saved: sumFlow(now.saved, 'out'), eggs,
    before: old.any ? { spent: sumFlow(old.spent, 'out'), saved: sumFlow(old.saved, 'out'), changes: changesOf(now.spent, old.spent) } : null,
  };
}

// La moneda más chiquita, en valores redondos, con la que la torre más alta todavía cabe.
export function coinFor(piles: Pile[]): number {
  const highest = Math.max(1, ...piles.map(({ amount }) => amount));
  for (let ten = 1000; ; ten *= 10) for (const times of [1, 2, 5]) if (highest <= ten * times * MOST_COINS) return ten * times;
}
export const coinsIn = (amount: number, coin: number) => Math.max(1, Math.round(amount / coin));
