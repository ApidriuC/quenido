import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/domain/calendar/dates';
import { checkChore, cleanChore, comingDays, draftOf, myPending, newChore, passTurn, planChore, theirPending, todayJobs, turnOf, usualChores, type Chore, type Couple } from '../../src/domain/chores/chores';

const MONDAY = '2026-12-28', TUESDAY = '2026-12-29', EVERY = [0, 1, 2, 3, 4, 5, 6];
const member = (userId: string, seat: 1 | 2) => ({ userId, seat, income: 0, birthday: null, bird: { name: userId, color: 'azul' as const } });
const ana = member('ana', 1), beto = member('beto', 2), mine: Couple = { me: ana, partner: beto }, theirs: Couple = { me: beto, partner: ana }, alone: Couple = { me: ana, partner: null };
const chore = (over: Partial<Chore> = {}): Chore => ({ id: 'c', name: 'Cocinar', icon: 'olla', days: EVERY, rotates: true, who: 'ana', startsOn: MONDAY, startsAt: null, lentOn: null, doneOn: null, doneBy: null, thanked: false, ...over });
const week = (one: Chore, couple = mine) => EVERY.map((i) => turnOf(one, addDays(MONDAY, i), couple));

describe('los turnos', () => {
  it('se turnan solos cada vez que toca, y los dos ven lo mismo', () => {
    expect(week(chore())).toEqual(['ana', 'beto', 'ana', 'beto', 'ana', 'beto', 'ana']);
    expect(week(chore(), theirs)).toEqual(week(chore()));
    const saturdays = chore({ days: [5] });
    expect([5, 12, 19, 26].map((i) => turnOf(saturdays, addDays(MONDAY, i), mine))).toEqual(['ana', 'beto', 'ana', 'beto']);
  });

  it('cuenta bien aunque hayan pasado meses', () => {
    for (const days of [[0], [1, 4], [0, 2, 5], EVERY]) {
      const one = chore({ days, startsOn: '2026-01-07' });
      let count = 0;
      for (let day = one.startsOn; day <= '2026-12-31'; day = addDays(day, 1)) {
        expect(turnOf(one, day, mine), `${days} ${day}`).toBe(count % 2 ? 'beto' : 'ana');
        if (todayJobs([one], day, mine).length) count++;
      }
      expect(count).toBeGreaterThan(50);
    }
  });

  it('los fijos no se turnan, y sin pareja todo es mío', () => {
    expect(new Set(week(chore({ rotates: false, who: 'beto' })))).toEqual(new Set(['beto']));
    expect(new Set(week(chore({ who: 'beto' }), alone))).toEqual(new Set(['ana']));
  });

  it('si falta quién empieza, los dos llegan a la misma respuesta', () => {
    for (const who of [null, 'alguien']) expect([week(chore({ who })), week(chore({ who }), theirs)]).toEqual([week(chore()), week(chore())]);
  });

  it('pasar el turno lo cambia de hoy en adelante, y pasarlo otra vez lo devuelve', () => {
    const passed = { ...chore(), ...passTurn(chore(), TUESDAY, mine) };
    expect([0, 1, 2].map((i) => turnOf(passed, addDays(TUESDAY, i), mine))).toEqual(['ana', 'beto', 'ana']);
    const back = { ...passed, ...passTurn(passed, TUESDAY, theirs) };
    expect(turnOf(back, TUESDAY, mine)).toBe('beto');
  });

  it('en los fijos solo se presta por ese día', () => {
    const fixed = chore({ rotates: false }), lent = { ...fixed, ...passTurn(fixed, TUESDAY, mine) };
    expect([0, 1, 2].map((i) => turnOf(lent, addDays(MONDAY, i), mine))).toEqual(['ana', 'beto', 'ana']);
    expect({ ...lent, ...passTurn(lent, TUESDAY, mine) }).toEqual(fixed);
  });
});

describe('lo de hoy y lo que viene', () => {
  const list = [
    chore({ id: 'hecho', doneOn: MONDAY, doneBy: 'beto' }), chore({ id: 'suyo', who: 'beto', startsAt: '07:00' }), chore({ id: 'tarde', startsAt: '20:00' }),
    chore({ id: 'temprano', startsAt: '08:00' }), chore({ id: 'sin hora' }), chore({ id: 'martes', days: [1] }), chore({ id: 'después', startsOn: TUESDAY }),
  ];

  it('primero lo que falta, por hora y sin importar a quién le toca', () => {
    const jobs = todayJobs(list, MONDAY, mine);
    expect(jobs.map(({ chore: { id } }) => id)).toEqual(['suyo', 'temprano', 'tarde', 'sin hora', 'hecho']);
    expect([myPending(jobs).length, theirPending(jobs).length]).toEqual([3, 1]);
  });

  it('pasar el turno no mueve ningún oficio de su puesto', () => {
    const order = (chores: Chore[]) => todayJobs(chores, MONDAY, mine).map(({ chore: { id } }) => id), before = order(list);
    for (const rotates of [true, false]) for (const { id } of list) expect(order(list.map((one) => (one.id === id ? { ...one, rotates, ...passTurn({ ...one, rotates }, MONDAY, mine) } : one))).filter((one) => before.includes(one))).toEqual(before);
  });

  it('lo hecho cuenta para quien lo hizo, y al otro día vuelve a faltar', () => {
    const done = chore({ doneOn: MONDAY, doneBy: 'beto' });
    expect(todayJobs([done], MONDAY, mine)).toMatchObject([{ done: true, mine: false }]);
    expect(todayJobs([done], TUESDAY, mine)).toMatchObject([{ done: false, mine: false }]);
  });

  it('muestra los seis días que siguen, con lo de cada uno', () => {
    const days = comingDays([chore(), chore({ id: 'jueves', days: [3], rotates: false, who: 'beto' })], MONDAY, mine);
    expect(days.map(({ date }) => date)).toEqual([1, 2, 3, 4, 5, 6].map((i) => addDays(MONDAY, i)));
    expect(days.map((day) => [day.mine.length, day.theirs.length])).toEqual([[0, 1], [1, 0], [0, 2], [1, 0], [0, 1], [1, 0]]);
  });
});

describe('anotar y corregir', () => {
  const draft = { ...newChore(mine), name: 'barrer', days: [2, 0, 2] };

  it('arregla el nombre y los días, y empieza hoy', () => {
    expect(planChore(draft, null, TUESDAY, mine)).toEqual({ ...draft, name: 'Barrer', days: [0, 2], startsOn: TUESDAY });
    expect(cleanChore({ ...draft, days: [9, -1, 6] }).days).toEqual([6]);
  });

  it('cambiar el nombre o la hora no mueve los turnos', () => {
    const old = chore(), form = draftOf(old, TUESDAY, mine);
    expect(form.who).toBe('beto');
    expect(planChore({ ...form, name: 'Hacer la cena', startsAt: '18:00' }, old, TUESDAY, mine)).toMatchObject({ who: 'ana', startsOn: MONDAY });
  });

  it('cambiar los días o a quién le toca los vuelve a empezar', () => {
    const old = chore(), form = draftOf(old, TUESDAY, mine);
    expect(planChore({ ...form, days: [1, 3] }, old, TUESDAY, mine)).toMatchObject({ who: 'beto', startsOn: TUESDAY });
    expect(planChore({ ...form, who: 'ana' }, old, TUESDAY, mine)).toMatchObject({ who: 'ana', startsOn: TUESDAY });
  });

  it('si ya se hizo hoy, el cambio empieza mañana y lo de hoy sigue hecho', () => {
    const old = chore({ doneOn: MONDAY, doneBy: 'ana' }), form = draftOf(old, MONDAY, mine), plan = planChore({ ...form, who: 'ana' }, old, MONDAY, mine);
    expect([form.who, plan.startsOn]).toEqual(['beto', TUESDAY]);
    expect(todayJobs([{ ...old, ...plan }], MONDAY, mine)).toMatchObject([{ done: true, mine: true }]);
  });

  it('prestarlo por hoy no se confunde con el dueño al corregirlo', () => {
    const lent = chore({ rotates: false, lentOn: MONDAY });
    expect(draftOf(lent, MONDAY, mine).who).toBe('ana');
  });

  it('marca lo que quedó mal', () => {
    expect(checkChore(newChore(mine))).toEqual({ name: 'chore_required', days: 'days_required', startsAt: null });
    expect(checkChore({ ...draft, name: '¿?', startsAt: '25:00' })).toEqual({ name: 'label_invalid', days: null, startsAt: 'time_invalid' });
    expect(checkChore({ ...draft, startsAt: '17:00' })).toEqual({ name: null, days: null, startsAt: null });
  });

  it('sugiere los de siempre que todavía no están', () => {
    expect(usualChores([]).length - usualChores([{ name: 'Cocinar' }]).length).toBe(1);
  });
});
