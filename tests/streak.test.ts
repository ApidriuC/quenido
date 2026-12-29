import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStreakService } from '../src/application/streak/streakService';
import { fail } from '../src/domain/shared/result';
import { DECOR, decorOf, freshPrizes, NO_RUN, viewStreak, type DecorId, type Run, type Streak } from '../src/domain/streak/streak';
import { createDemoGateways } from '../src/infrastructure/demo/demoGateways';
import { BLINKS, bulbs, flagLine, petalSpots, RIBBONS, turnAt } from '../src/presentation/art/garlands';
import { errorText } from '../src/presentation/copy/errors';
import { DECOR_WORDS, dayLabel, daysText, decorLabel, leftText, markText, needText, prizeWords, restsText, streakNote } from '../src/presentation/copy/streak';

const at = (run: Partial<Run>, over: Partial<Streak> = {}): Streak => ({ ...NO_RUN, on: '2026-12-29', theirs: false, nudged: false, bills: 0, eggs: 0, prizes: [], ...run, ...over });
const numbers = (path: string) => path.match(/-?\d+(\.\d+)?/g)!.map(Number);

afterEach(() => vi.useRealTimers());

describe('la racha en la app de ejemplo', () => {
  const setup = async () => {
    vi.useFakeTimers({ now: new Date('2026-12-29T15:00:00Z') });
    const { practice, nests, streak } = createDemoGateways(), service = createStreakService({ streak });
    const wait = async <T>(work: Promise<T>) => { await vi.advanceTimersByTimeAsync(400); return work; };
    const load = async () => { const reply = await wait(service.load()); if (!reply.ok) throw new Error(reply.code); return reply.value; };
    return { service, nests, practice, wait, load };
  };

  it('sin haber entrado no hay racha que mirar', async () => {
    const { service, wait } = await setup();
    expect(await wait(service.load())).toMatchObject({ ok: false, code: 'session_expired' });
  });

  it('avisarle a la pareja la hace entrar, sube la racha y gana el buzón una sola vez', async () => {
    const { service, practice, wait, load } = await setup();
    await wait(practice.example());
    expect(viewStreak(await load())).toMatchObject({ days: 14, together: false, restsLeft: 1 });
    expect(await wait(service.nudge())).toMatchObject({ ok: true });
    expect(await load()).toMatchObject({ nudged: true, theirs: false, days: 14 });
    await vi.advanceTimersByTimeAsync(5_000);
    const now = await load(), fresh = freshPrizes(now);
    expect(viewStreak(now)).toMatchObject({ days: 15, together: true });
    expect(fresh.map(({ id }) => id)).toEqual(['buzon']);
    expect(freshPrizes(await load())).toHaveLength(1);
    await wait(service.celebrate(fresh[0]!.at));
    const later = await load();
    expect([later.days, freshPrizes(later).length, later.prizes.length]).toEqual([15, 0, 4]);
  });

  it('guardar un adorno no lo quita, y al irse la pareja se conservan', async () => {
    const { service, nests, practice, wait, load } = await setup();
    await wait(practice.example());
    await wait(service.show('luces', false));
    expect((await load()).prizes.find(({ id }) => id === 'luces')).toMatchObject({ shown: false });
    await wait(nests.leave());
    const alone = await load();
    expect([alone.days, alone.best, alone.prizes.length]).toEqual([0, 0, 3]);
  });
});

describe('lo que dice la racha', () => {
  const note = (streak: Streak, paired = true) => streakNote(viewStreak(streak), streak.best, paired);

  it('explica cada momento', () => {
    expect(note(at({}), false)).toBe('La racha empieza cuando tu pareja se una al nido.');
    expect(note(at({}))).toBe('Si hoy entran los dos, empieza la racha.');
    expect(note(at({ days: 1, best: 1, lastOn: '2026-12-29', came: ['2026-12-29'] }))).toBe('Hoy entraron los dos. ¡Así empieza la racha!');
    expect(note(at({ days: 8, best: 8, lastOn: '2026-12-28' }))).toBe('Si hoy entran los dos, llegan a 9 días.');
    expect(note(at({ days: 8, best: 8, lastOn: '2026-12-27' }))).toBe('Gastaron un descanso y la racha sigue viva. Si hoy entran los dos, llegan a 9 días.');
    expect(note(at({ days: 8, best: 8, lastOn: '2026-12-26' }))).toContain('Gastaron 2 descansos');
    expect(note(at({ days: 8, best: 8, lastOn: '2026-12-20' }))).toBe('La racha se apagó. Si hoy entran los dos, vuelve a empezar.');
  });

  it('cuenta en singular y en plural', () => {
    expect([daysText(1), daysText(2), restsText(0), restsText(1), restsText(2)]).toEqual(['1 día', '2 días', 'Ya no les quedan descansos este mes.', 'Este mes les queda 1 descanso.', 'Este mes les quedan 2 descansos.']);
    expect([dayLabel('2026-12-29', '2026-12-29'), dayLabel('2026-12-28', '2026-12-29'), markText('2026-12-24', 'rest')]).toEqual(['Hoy', 'Lu', expect.stringMatching(/día de descanso$/)]);
  });

  it('dice cuánto falta para cada adorno', () => {
    const decor = decorOf(at({ days: 14, best: 14, lastOn: '2026-12-28' }, { bills: 19, eggs: 1, prizes: [{ id: 'flores', at: '', shown: true, fresh: false }, { id: 'luces', at: '', shown: false, fresh: false }] })), find = (id: DecorId) => decor.find((one) => one.id === id)!;
    expect(decor.map(({ id }) => id)).toEqual(DECOR.map(({ id }) => id));
    expect([leftText(find('buzon')), leftText(find('banderines')), leftText(find('coronas')), leftText(find('arcoiris'))]).toEqual(['Falta 1 día de racha', 'Falta 1 pago a tiempo', 'Faltan 2 metas por cumplir', 'Faltan 36 días de racha']);
    expect([needText(find('casita')), needText(find('coronas')), needText(find('globo'))]).toEqual(['La primera meta cumplida', '3 metas cumplidas', '10 pagos a tiempo']);
    expect([decorLabel(find('flores')), decorLabel(find('luces')), decorLabel(find('buzon'))]).toEqual(['Flores: en el nido', 'Lucecitas: guardado', 'Buzón: Racha de 15 días, van 14']);
  });

  it('celebra uno o varios premios', () => {
    const decor = decorOf(at({}));
    expect(prizeWords([{ id: 'casita' }], decor)).toEqual({ title: '¡Ganaron la casita!', note: 'Cumplieron su primera meta.' });
    expect(prizeWords([{ id: 'flores' }, { id: 'globo' }], decor)).toEqual({ title: '¡Ganaron 2 adornos!', note: 'Las flores y el globo.' });
    expect(prizeWords([], decor)).toEqual({ title: '', note: '' });
    for (const { id } of DECOR) expect(DECOR_WORDS[id].the).toContain(DECOR_WORDS[id].name.toLowerCase());
    expect(errorText(fail('partner_silent'))).toMatch(/avisos/);
  });
});

describe('los adornos dibujados', () => {
  it('las banderitas cuelgan de la cuerda sin montarse', () => {
    const { cord, flags } = flagLine(RIBBONS), spans = flags.map(({ d }) => numbers(d));
    expect(flags).toHaveLength(RIBBONS.count);
    expect(numbers(cord).slice(0, 2)).toEqual([RIBBONS.from, RIBBONS.y]);
    spans.forEach(([left, , right, , tip], i) => { expect(right).toBeGreaterThan(left!); expect(tip).toBeCloseTo((left! + right!) / 2, 0); if (i) expect(left).toBeGreaterThan(spans[i - 1]![2]!); });
  });

  it('las lucecitas quedan parejas a lado y lado del nido', () => {
    const { spots } = bulbs();
    spots.forEach(({ x, y }, i) => { const twin = spots[spots.length - 1 - i]!; expect(x + twin.x).toBeCloseTo(392, 0); expect(y).toBeCloseTo(twin.y, 0); });
    expect(petalSpots()).toHaveLength(5);
  });

  it('el globo se mece y vuelve al mismo punto', () => {
    expect([turnAt(0), turnAt(0.25), turnAt(0.75)]).toEqual([0, 4, -4]);
    expect(turnAt(1)).toBeCloseTo(0, 9);
    expect(BLINKS).toBeGreaterThan(1);
  });
});
