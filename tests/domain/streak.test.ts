import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/domain/calendar/dates';
import { DECOR, decorOf, earned, freshPrizes, meet, nextDecor, NO_RUN, shownDecor, viewStreak, type Run, type Streak } from '../../src/domain/streak/streak';

const together = (days: string[], from: Run = NO_RUN) => days.reduce(meet, from);
const row = (start: string, count: number) => Array.from({ length: count }, (_, i) => addDays(start, i));
const at = (run: Run, on: string, over: Partial<Streak> = {}): Streak => ({ ...run, on, theirs: false, nudged: false, bills: 0, eggs: 0, prizes: [], ...over });
const marks = (streak: Streak) => viewStreak(streak).week.map(({ mark }) => mark);

describe('la racha de los dos', () => {
  it('suma un día por cada día en que entran los dos, y el mismo día no suma dos veces', () => {
    const run = together([...row('2026-12-01', 5), '2026-12-05']);
    expect(run).toMatchObject({ days: 5, best: 5, lastOn: '2026-12-05', rests: [] });
    expect(meet(run, '2026-12-04')).toBe(run);
  });

  it('los días que faltan gastan descansos y no suman', () => {
    const run = together(['2026-12-10', '2026-12-11', '2026-12-13', '2026-12-15']);
    expect(run).toMatchObject({ days: 4, rests: ['2026-12-12', '2026-12-14'] });
    expect(viewStreak(at(run, '2026-12-15'))).toMatchObject({ days: 4, together: true, rested: 0, restsLeft: 0 });
  });

  it('sin descansos vuelve a empezar, y la mejor racha se conserva', () => {
    const run = together(['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-16']);
    expect(run).toMatchObject({ days: 1, best: 3, rests: ['2026-12-12', '2026-12-13'] });
    expect(together(['2026-12-01', '2026-12-05'])).toMatchObject({ days: 1, rests: [] });
  });

  it('cada mes trae sus descansos, y un hueco entre dos meses se cobra a cada uno', () => {
    const run = together(['2027-01-29', '2027-02-03']);
    expect(run).toMatchObject({ days: 2, rests: ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02'] });
    expect(meet(run, '2027-02-05')).toMatchObject({ days: 1 });
    expect(together(['2027-01-29', '2027-02-04'])).toMatchObject({ days: 1 });
    expect(together([...row('2027-02-28', 32), '2027-04-02'], run).rests).toEqual(['2027-04-01']);
  });

  it('muestra el día que se está gastando un descanso y cuándo ya se apagó', () => {
    const run = together(row('2026-12-01', 6));
    expect(viewStreak(at(run, '2026-12-08'))).toMatchObject({ days: 6, together: false, rested: 1, restsLeft: 1 });
    expect(marks(at(run, '2026-12-08'))).toEqual(['both', 'both', 'both', 'both', 'both', 'rest', 'waiting']);
    expect(viewStreak(at(run, '2026-12-10'))).toMatchObject({ days: 0, restsLeft: 2 });
    expect(marks(at(run, '2026-12-10'))).toEqual(['both', 'both', 'both', 'missed', 'missed', 'missed', 'waiting']);
    expect(marks(at(NO_RUN, '2026-12-10'))).toEqual([...Array<string>(6).fill('missed'), 'waiting']);
  });

  it('solo recuerda lo necesario', () => {
    const run = together(row('2026-01-01', 300));
    expect([run.days, run.came.length]).toEqual([300, 14]);
  });
});

describe('los adornos', () => {
  const prize = (id: 'flores' | 'globo', over = {}) => ({ id, at: '2026-12-01T00:00:00Z', shown: true, fresh: false, ...over });

  it('se ganan por racha, por pagos a tiempo y por metas', () => {
    expect(earned({ best: 2, bills: 9, eggs: 0 })).toEqual([]);
    expect(earned({ best: 7, bills: 10, eggs: 1 })).toEqual(['flores', 'luces', 'globo', 'casita']);
    expect(earned({ best: 50, bills: 20, eggs: 3 })).toHaveLength(DECOR.length);
  });

  it('lo ganado se queda aunque la racha se apague, y lo que falta cuenta la racha de hoy', () => {
    const list = decorOf(at({ ...together(row('2026-12-01', 9)), best: 9 }, '2026-12-20', { prizes: [prize('flores', { shown: false })], bills: 25 }));
    expect(list[0]).toEqual({ id: 'flores', by: 'streak', goal: 3, have: 0, won: true, shown: false });
    expect(list.find(({ id }) => id === 'luces')).toMatchObject({ have: 0, won: false });
    expect(list.find(({ id }) => id === 'globo')).toMatchObject({ have: 10 });
  });

  it('lo que sigue es lo que va más cerca, y al tenerlos todos no hay más', () => {
    const list = decorOf(at(together(row('2026-12-01', 5)), '2026-12-05', { bills: 9 }));
    expect(nextDecor(list.map((one) => (one.id === 'flores' ? { ...one, won: true } : one)))?.id).toBe('globo');
    expect(nextDecor(list.map((one) => ({ ...one, won: true })))).toBeNull();
  });

  it('separa lo que está puesto y lo que falta celebrar', () => {
    const streak = at(NO_RUN, '2026-12-05', { prizes: [prize('flores', { shown: false }), prize('globo', { fresh: true })] });
    expect(shownDecor(streak)).toEqual(['globo']);
    expect(freshPrizes(streak).map(({ id }) => id)).toEqual(['globo']);
  });
});
