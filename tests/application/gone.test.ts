import { describe, expect, it } from 'vitest';
import { staying, withoutGone } from '../../src/application/home/gone';
import type { Home } from '../../src/application/home/homeService';

const rows = (...ids: string[]) => ids.map((id) => ({ id }));
const home = {
  nest: { id: 'nido' }, events: rows('e1', 'e2'), goals: rows('g1', 'g2'), notes: rows('n1'), chores: rows('c1', 'c2'), market: { things: rows('t1', 't2'), budget: 5 },
  ledger: { bills: rows('b1', 'b2'), movements: rows('m1', 'm2'), start: { shared: 1, saving: 2, own: 3 }, put: { g2: 4 } },
} as unknown as Home;

describe('lo que se acaba de borrar', () => {
  it('sale de su lista y lo demás queda igual', () => {
    expect(withoutGone(home, new Set(['e1', 'g1', 'c1', 't1', 'b1', 'm1']))).toEqual({
      ...home, events: rows('e2'), goals: rows('g2'), chores: rows('c2'), market: { things: rows('t2'), budget: 5 }, ledger: { ...home.ledger, bills: rows('b2'), movements: rows('m2') },
    });
    expect(home.market.things).toHaveLength(2);
  });

  it('sin nada borrado no arma listas nuevas', () => {
    expect(withoutGone(home, new Set())).toBe(home);
    const seen = withoutGone(home, new Set(['t1']));
    expect([seen.chores, seen.ledger.movements]).toEqual([home.chores, home.ledger.movements]);
    expect(seen.chores).toBe(home.chores);
    expect(staying(home.goals, new Set(['otro']))).toBe(home.goals);
  });
});
