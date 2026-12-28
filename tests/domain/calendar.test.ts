import { describe, expect, it } from 'vitest';
import { addDays, ageOn, isRealDate, longDate, monthGrid, shiftMonth } from '../../src/domain/calendar/dates';
import { nextOccurrence, occursOn, type Repeats } from '../../src/domain/calendar/recurrence';

describe('fechas', () => {
  it('nombra, suma y valida', () => {
    expect(longDate('2026-12-28')).toBe('Lunes 28 de diciembre');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect([isRealDate('2028-02-29'), isRealDate('2027-02-29'), isRealDate('2027-13-01'), isRealDate('hoy')]).toEqual([true, false, false, false]);
    expect([ageOn('1997-12-28', '2026-12-28'), ageOn('1997-12-29', '2026-12-28')]).toEqual([29, 28]);
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
  it('arma el mes empezando en lunes', () => {
    const grid = monthGrid(2026, 12);
    expect(grid.indexOf('2026-12-01')).toBe(1);
    expect(grid).toHaveLength(35);
  });
});

describe('fechas que se repiten', () => {
  it('la próxima siempre es la primera que cumple', () => {
    const cases: [string, Repeats][] = [['2024-02-29', 'year'], ['2026-01-31', 'month'], ['2025-11-30', 'quarter'], ['2026-03-15', 'half'], ['2026-12-01', 'week']];
    for (const [startsOn, repeats] of cases) for (let i = 0; i < 400; i += 7) {
      const from = addDays('2026-12-28', i);
      let expected = from;
      while (!occursOn({ startsOn, repeats }, expected)) expected = addDays(expected, 1);
      expect(nextOccurrence({ startsOn, repeats }, from), `${startsOn} ${repeats} ${from}`).toBe(expected);
    }
  });
  it('lo que no se repite y ya pasó no vuelve', () => expect(nextOccurrence({ startsOn: '2026-01-01', repeats: 'none' }, '2026-12-28')).toBeNull());
});
