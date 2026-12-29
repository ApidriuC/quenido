import { describe, expect, it } from 'vitest';
import type { Movement } from '../../src/domain/money/ledger';
import { coinFor, coinsIn, monthTale } from '../../src/domain/money/tale';

const move = (icon: string, amount: number, movedOn: string, over: Partial<Movement> = {}): Movement =>
  ({ id: `${icon}${movedOn}${amount}`, ownerId: 'ana', name: icon, icon, amount, flow: 'out', source: 'shared', movedOn, billId: null, dueOn: null, goalId: null, household: false, toGoal: false, things: null, ...over });
const egg = (goalId: string | null, name: string, amount: number, movedOn: string, over: Partial<Movement> = {}) => move('casa', amount, movedOn, { goalId, name, toGoal: true, ...over });
const own = { source: 'own' } as const;

describe('resumen del mes', () => {
  it('junta por tipo de gasto, cuenta aparte lo ahorrado y compara con el mes anterior', () => {
    const tale = monthTale([
      move('casa', 1_400_000, '2026-11-05'), move('luz', 140_000, '2026-11-09'), move('agua', 60_000, '2026-11-30'), move('mercado', 300_000, '2026-11-12'), egg('g1', 'Playa', 200_000, '2026-11-20'), egg('g1', 'Playa', 100_000, '2026-11-21'),
      move('casa', 1_400_000, '2026-10-05'), move('mercado', 450_000, '2026-10-31'), move('cena', 80_000, '2026-10-20'), egg('g1', 'Playa', 250_000, '2026-10-02'),
      move('casa', 1_400_000, '2026-12-01'), move('casa', 1_400_000, '2026-09-30'), move('dinero', 900_000, '2026-11-15', { flow: 'in' }),
    ], 2026, 11);
    expect(tale).toEqual({
      year: 2026, month: 11, spent: 1_900_000, count: 4, saved: 300_000, eggs: [{ goalId: 'g1', name: 'Playa', amount: 300_000 }],
      piles: [{ on: 'home', amount: 1_400_000 }, { on: 'market', amount: 300_000 }, { on: 'bills', amount: 200_000 }],
      before: { spent: 1_930_000, saved: 250_000, changes: [{ on: 'bills', amount: 200_000 }, { on: 'market', amount: -150_000 }, { on: 'outings', amount: -80_000 }] },
    });
  });

  it('deja por fuera lo privado, aunque sea de quien mira', () => {
    const tale = monthTale([
      move('mercado', 200_000, '2026-11-12', { ...own, household: true, things: 8 }), move('ropa', 90_000, '2026-11-13', own), egg('g1', 'Playa', 50_000, '2026-11-14', own),
    ], 2026, 11);
    expect(tale).toMatchObject({ spent: 200_000, count: 1, saved: 0, eggs: [], piles: [{ on: 'market', amount: 200_000 }] });
    expect(monthTale([move('ropa', 90_000, '2026-11-13', own)], 2026, 11)).toBeNull();
  });

  it('con muchos tipos muestra cuatro torres que suman todo', () => {
    const icons = ['casa', 'mercado', 'luz', 'maletin', 'bus', 'ropa', 'avion'], tale = monthTale(icons.map((icon, i) => move(icon, 100_000 * (7 - i), '2026-11-02')), 2026, 11)!;
    expect(tale.piles.map(({ on }) => on)).toEqual(['home', 'market', 'bills', 'rest']);
    expect(tale.piles.reduce((total, { amount }) => total + amount, 0)).toBe(tale.spent);
  });

  it('sin nada en el mes no hay resumen, y sin mes anterior no compara', () => {
    expect(monthTale([], 2026, 11)).toBeNull();
    expect(monthTale([move('casa', 10_000, '2026-10-05')], 2026, 11)).toBeNull();
    expect(monthTale([move('casa', 10_000, '2026-01-05')], 2026, 1)).toMatchObject({ before: null });
    expect(monthTale([move('casa', 10_000, '2026-01-05'), move('casa', 7_000, '2025-12-31')], 2026, 1)).toMatchObject({ before: { spent: 7_000, changes: [{ on: 'home', amount: 3_000 }] } });
  });

  it('conserva los huevitos que ya quitaron', () => {
    expect(monthTale([egg(null, 'Moto', 10_000, '2026-11-02'), egg(null, 'Moto', 5_000, '2026-11-03'), egg('g2', 'Moto', 40_000, '2026-11-04')], 2026, 11)?.eggs)
      .toEqual([{ goalId: 'g2', name: 'Moto', amount: 40_000 }, { goalId: null, name: 'Moto', amount: 15_000 }]);
  });

  it('escoge monedas redondas y nunca arma torres eternas', () => {
    expect([1, 14_000, 14_001, 1_400_000, 1_400_001, 999_999_999].map((amount) => coinFor([{ on: 'home', amount }]))).toEqual([1000, 1000, 2000, 100_000, 200_000, 100_000_000]);
    for (let amount = 1; amount < 1e9; amount *= 3) { const coins = coinsIn(amount, coinFor([{ on: 'home', amount }])); expect(coins).toBeGreaterThan(0); expect(coins).toBeLessThanOrEqual(14); }
  });
});
