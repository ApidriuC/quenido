import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../../src/domain/calendar/dates';
import { DECOR, meet, NO_RUN, viewStreak, type Run, type Streak } from '../../src/domain/streak/streak';
import { createNestGateway } from '../../src/infrastructure/supabase/nestGateway';
import { createStreakGateway } from '../../src/infrastructure/supabase/streakGateway';
import { openDatabase, type Database, type Who } from './database';
import { connect } from './server';

type Person = NonNullable<Who>;
let base: Database, ana: Person, beto: Person, spy: Person, day: string;

const good = { ok: true }, P256DH = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', AUTH = 'BTBZMqHH6r4Tts7J_aSIgg';
const of = (who: Person) => { const db = connect(base, who); return { streak: createStreakGateway(db), nest: createNestGateway(db) }; };
const rows = async <T>(sql: string, params: unknown[] = []) => (await base.db.query<T>(sql, params)).rows;
const nestId = async (who: Person) => (await rows<{ nest_id: string }>('select nest_id from public.members where user_id = $1', [who.id]))[0]!.nest_id;
const pair = async (host = ana, guest = beto) => {
  const invite = await of(host).nest.createInvite();
  if (!invite.ok) throw new Error(invite.code);
  expect(await of(guest).nest.join(invite.value.code)).toEqual(good);
};
const visit = async (who: Person): Promise<Streak> => { const found = await of(who).streak.visit(); if (!found.ok) throw new Error(found.code); return found.value; };
const both = async () => { await visit(ana); return visit(beto); };
const put = async (run: Partial<Run>) => {
  const { days, best, lastOn, came, rests } = { ...NO_RUN, ...run };
  await base.db.query(`insert into private.streaks (nest_id, days, best, last_on, came, rests) values ($1, $2, $3, $4, $5, $6) on conflict (nest_id) do update set days = excluded.days, best = excluded.best, last_on = excluded.last_on, came = excluded.came, rests = excluded.rests`, [await nestId(ana), days, Math.max(best, days), lastOn, came, rests]);
};
const pay = async (who: Person, count: number, late = 0, source = 'shared') => base.db.query(`insert into public.movements (nest_id, owner_id, name, icon, amount, source, moved_on, due_on) select $1, $2, 'Luz', 'luz', 1000, $3, date '2026-11-01' + $4::integer, date '2026-11-01' from generate_series(1, $5::integer)`, [await nestId(who), who.id, source, late, count]);

beforeAll(async () => {
  base = await openDatabase();
  await base.db.exec(`create schema net; create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ select 1::bigint $$;`);
});
beforeEach(async () => {
  await base.db.exec('delete from auth.users; delete from public.nests');
  ana = (await base.signUp('Ana'))!; beto = (await base.signUp('Beto'))!; spy = (await base.signUp('Espia'))!;
  day = (await rows<{ day: string }>(`select to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD') as day`))[0]!.day;
});

describe('la racha en el servidor', () => {
  it('sola no empieza, y con los dos suma una sola vez al día', async () => {
    expect(await visit(ana)).toEqual({ ...NO_RUN, on: day, theirs: false, nudged: false, bills: 0, eggs: 0, prizes: [] });
    await pair();
    expect(await visit(ana)).toMatchObject({ days: 0, theirs: false });
    expect(await visit(beto)).toMatchObject({ days: 1, theirs: true, lastOn: day, came: [day] });
    for (const who of [ana, beto, ana]) expect(await visit(who)).toMatchObject({ days: 1, best: 1, theirs: true });
  });

  it('el servidor y la app llevan la misma cuenta', async () => {
    await pair();
    const lasts = Array.from({ length: 8 }, (_, i) => addDays(day, -i)), rests = [[], [addDays(day, -2)], [addDays(day, -3), addDays(day, -8)], [addDays(day, -30), addDays(day, -31), addDays(day, -70)]];
    for (const lastOn of lasts) for (const resting of rests) {
      const run: Run = { days: 6, best: 9, lastOn, came: [addDays(day, -20), lastOn], rests: resting.filter((one) => one < lastOn).sort() };
      await base.db.exec('delete from private.visits');
      await put(run);
      const seen = await visit(ana);
      expect(viewStreak(seen).days, `${lastOn} ${resting}`).toBe(viewStreak({ ...seen, ...run }).days);
      const { days, best, lastOn: last, came, rests: used } = await visit(beto);
      expect({ days, best, lastOn: last, came, rests: used }, `${lastOn} ${resting}`).toEqual(meet(run, day));
    }
  });

  it('los premios del servidor son los mismos de la app', async () => {
    expect(await rows('select id, kind as by, goal from private.prizes()')).toEqual(DECOR.map(({ id, by, goal }) => ({ id, by, goal })));
    const { rows: allowed } = await base.db.query<{ rule: string }>(`select pg_get_constraintdef(oid) as rule from pg_constraint where conname = 'decor_id_check'`);
    for (const { id } of DECOR) expect(allowed[0]!.rule).toContain(`'${id}'`);
  });

  it('nadie la lee ni la inventa por fuera, ni toca la de otro nido', async () => {
    await pair(); await put({ days: 2, lastOn: addDays(day, -1) }); await both();
    const nest = await nestId(ana);
    for (const sql of ['select * from private.streaks', 'select * from private.visits', 'select * from private.decor', `update private.streaks set days = 50`, `insert into private.visits (user_id, seen_on) values ('${beto.id}', '2030-01-01')`, `insert into private.decor (nest_id, id) values ('${nest}', 'coronas')`, `select private.clear_streak('${nest}')`, 'select private.call_streaks()', 'select private.prizes()']) await expect(base.as(ana, sql), sql).rejects.toThrow(/permission denied/);
    for (const call of ['visit()', `show_decor('flores', false)`, 'nudge_partner()', 'cheer_decor(now())']) await expect(base.as(null, `select public.${call}`), call).rejects.toThrow(/login_needed/);
    expect(await visit(spy)).toMatchObject({ days: 0, prizes: [] });
    expect(await of(spy).streak.show('flores', false)).toEqual({ ok: false, code: 'not_found' });
    expect(await visit(ana)).toMatchObject({ days: 3, prizes: [{ id: 'flores', shown: true }] });
    const ghost = (await base.signUp('Fantasma', false))!;
    await expect(base.as(ghost, 'select visit()')).rejects.toThrow(/not_allowed/);
  });
});

describe('los adornos en el servidor', () => {
  it('se ganan con lo del hogar pagado a tiempo y con metas cumplidas, nunca con lo propio ni lo atrasado', async () => {
    await pay(ana, 9); await pay(ana, 5, 1); await pay(ana, 5, 0, 'own');
    expect(await visit(ana)).toMatchObject({ bills: 9, prizes: [] });
    await pay(ana, 1);
    await base.as(ana, `insert into goals (name, target, saved, color) values ('Playa', 1000, 1000, '#ffd63d')`);
    const { bills, eggs, prizes } = await visit(ana);
    expect([bills, eggs, prizes.map(({ id }) => id).sort(), prizes.every(({ fresh }) => fresh)]).toEqual([10, 1, ['casita', 'globo'], true]);
  });

  it('cada quien los celebra una vez, y ponerlos o guardarlos se ve en los dos celulares', async () => {
    await pair(); await put({ days: 6, lastOn: addDays(day, -1) }); await both();
    const { prizes } = await visit(ana);
    expect(prizes.map(({ id, fresh }) => [id, fresh])).toEqual([['flores', true], ['luces', true]]);
    expect(await of(ana).streak.celebrate(prizes[0]!.at)).toEqual(good);
    expect((await visit(ana)).prizes.map(({ fresh }) => fresh)).toEqual([false, true]);
    expect(await of(ana).streak.celebrate('2999-01-01')).toEqual(good);
    expect((await visit(ana)).prizes.map(({ fresh }) => fresh)).toEqual([false, false]);
    expect((await visit(beto)).prizes.map(({ fresh }) => fresh)).toEqual([true, true]);
    expect(await of(beto).streak.show('luces', false)).toEqual(good);
    expect((await visit(ana)).prizes.map(({ shown }) => shown)).toEqual([true, false]);
    expect(await of(ana).streak.show('coronas', true)).toEqual({ ok: false, code: 'not_found' });
    await pay(ana, 10);
    expect((await visit(ana)).prizes.at(-1)).toMatchObject({ id: 'globo', fresh: true });
  });

  it('se quedan aunque la racha se apague o se borre lo que los ganó', async () => {
    await pair(); await put({ days: 2, lastOn: addDays(day, -1) }); await pay(ana, 10); await both();
    await base.db.exec('delete from public.movements; delete from private.visits');
    await put({ days: 3, best: 3, lastOn: addDays(day, -9) });
    expect(await both()).toMatchObject({ days: 1, best: 3, bills: 0, prizes: [{}, {}] });
  });

  it('al enlazarse se juntan sin repetir la fiesta, y al irse les quedan a los dos pero la racha empieza de cero', async () => {
    await pay(ana, 10); await visit(ana);
    await base.as(beto, `insert into goals (name, target, saved, color) values ('Moto', 1000, 1000, '#ffd63d')`); await visit(beto);
    await pair();
    expect((await visit(beto)).prizes.map(({ id, fresh }) => [id, fresh])).toEqual([['globo', false], ['casita', false]]);
    await visit(ana); await put({ days: 9, lastOn: day });
    expect(await of(beto).nest.leave()).toEqual(good);
    for (const who of [ana, beto]) expect(await visit(who)).toMatchObject({ days: 0, best: 0, came: [], theirs: false, prizes: [{ id: 'globo' }, { id: 'casita' }] });
    await pair(spy, beto);
    expect(await visit(spy)).toMatchObject({ days: 1, best: 1, prizes: [{ id: 'globo', fresh: false }, { id: 'casita', fresh: false }] });
  });

  it('al borrar una cuenta, la pareja conserva los adornos', async () => {
    await pair(); await put({ days: 2, lastOn: addDays(day, -1) }); await both();
    await base.as(beto, 'select delete_account()');
    expect(await rows('select 1 from private.visits where user_id = $1', [beto.id])).toEqual([]);
    expect(await visit(ana)).toMatchObject({ days: 0, best: 0, prizes: [{ id: 'flores' }] });
  });
});

describe('los avisos de la racha', () => {
  const phone = (who: Person, streak: boolean | null = null) => base.as(who, 'select save_device($1, $2, $3, null, null, $4)', [`https://web.push.apple.com/${who.id}`, P256DH, AUTH, streak]);
  const waiting = () => rows<{ user_id: string; kind: string; title: string; body: string }>('select user_id, kind, title, body from private.alerts order by title, user_id');
  const ring = async (ago = '1 minute') => { await base.db.exec(`update private.streaks set rings_at = now() - interval '${ago}'`); await base.db.exec('select private.ring_alerts()'); };
  const dayBefore = async () => (await rows<{ day: string }>(`select to_char((now() - interval '1 minute') at time zone 'America/Bogota', 'YYYY-MM-DD') as day`))[0]!.day;

  it('suena a las 8 de la noche del día siguiente, y deja de sonar cuando ya no hay nada que salvar', async () => {
    await pair(); await both();
    const ringOf = async (run: Partial<Run>) => { await put(run); return (await rows<{ at: string | null }>(`select to_char(private.streak_ring(s) at time zone 'America/Bogota', 'YYYY-MM-DD HH24:MI') as at from private.streaks s`))[0]!.at; };
    expect(await ringOf({ days: 3, lastOn: day })).toBe(`${addDays(day, 1)} 20:00`);
    expect(await ringOf({ days: 3, lastOn: addDays(day, -7) })).toBeNull();
    expect(await ringOf({})).toBeNull();
  });

  it('le avisa solo a quien falta, y solo si la quiere', async () => {
    await pair(); await phone(ana); await phone(beto); await visit(ana);
    const now = await dayBefore();
    await base.db.query('update private.visits set seen_on = $1 where user_id = $2', [now, ana.id]);
    await put({ days: 14, lastOn: addDays(now, -1) });
    await ring(); await base.db.exec('select private.ring_alerts()');
    expect(await waiting()).toEqual([{ user_id: beto.id, kind: 'streak', title: 'No dejen apagar la racha', body: 'Van 14 días y hoy faltas tú.' }]);
    await base.db.exec('delete from private.alerts');
    await phone(beto, false); await ring();
    await phone(beto, true); await ring('2 hours');
    expect(await waiting()).toEqual([]);
  });

  it('avisarle a la pareja sale una vez al día, y nunca si ya entró o no tiene avisos', async () => {
    expect(await of(ana).streak.nudge()).toMatchObject({ ok: false });
    await pair(); await put({ days: 14, lastOn: addDays(day, -1) }); await visit(ana);
    expect(await of(ana).streak.nudge()).toEqual({ ok: false, code: 'partner_silent' });
    expect(await visit(ana)).toMatchObject({ nudged: false });
    await phone(beto);
    for (let i = 0; i < 4; i++) expect(await of(ana).streak.nudge()).toEqual(good);
    expect(await waiting()).toEqual([{ user_id: beto.id, kind: 'streak', title: 'Ana te espera en el nido', body: 'Entra hoy y la racha llega a 15 días.' }]);
    expect(await visit(ana)).toMatchObject({ nudged: true });
    await phone(ana); await visit(beto);
    expect(await of(ana).streak.nudge()).toEqual(good);
    expect(await waiting()).toHaveLength(1);
  });

  it('nadie los inventa ni los borra, y si fallan los demás salen igual', async () => {
    await pair(); await phone(beto); await visit(ana); await of(ana).streak.nudge();
    const fake = JSON.stringify([{ at: new Date(Date.now() + 3_600_000).toISOString(), kind: 'streak', title: 'Inventado', body: 'x' }]);
    await base.as(beto, 'select save_alerts($1::jsonb)', [fake]); await base.as(beto, `select save_alerts('[]'::jsonb)`);
    expect(await waiting()).toMatchObject([{ title: 'Ana te espera en el nido', body: 'Si hoy entran los dos, empieza la racha.' }]);
    await base.db.exec(`delete from private.alerts; insert into private.alerts (user_id, at, kind, title, body) values ('${beto.id}', now(), 'bills', 'Luz vence hoy', ''); alter table private.alerts add constraint broken check (kind <> 'streak') not valid`);
    try { const now = await dayBefore(); await put({ days: 2, lastOn: addDays(now, -1) }); await ring(); expect(await waiting()).toMatchObject([{ title: 'Luz vence hoy' }]); } finally { await base.db.exec('alter table private.alerts drop constraint broken'); }
  });
});
