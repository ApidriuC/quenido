import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../../src/domain/calendar/dates';
import { turnOf, type Chore, type ChorePlan, type Couple } from '../../src/domain/chores/chores';
import { createChoreGateway } from '../../src/infrastructure/supabase/choreGateway';
import { createNestGateway } from '../../src/infrastructure/supabase/nestGateway';
import { openDatabase, type Database, type Who } from './database';
import { connect } from './server';

type Person = NonNullable<Who>;
let base: Database, ana: Person, beto: Person, spy: Person;

const EVERY = [0, 1, 2, 3, 4, 5, 6], TODAY = '2026-12-28', good = { ok: true }, gone = { ok: false, code: 'not_found' };
const P256DH = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', AUTH = 'BTBZMqHH6r4Tts7J_aSIgg';
const cook = (over: Partial<ChorePlan> = {}): ChorePlan => ({ name: 'Cocinar', icon: 'olla', days: EVERY, rotates: true, who: ana.id, startsAt: null, startsOn: TODAY, ...over });
const of = (who: Person) => { const db = connect(base, who); return { chores: createChoreGateway(db), nest: createNestGateway(db) }; };
const nestId = async (who: Person) => (await base.db.query<{ nest_id: string }>('select nest_id from public.members where user_id = $1', [who.id])).rows[0]!.nest_id;
const pair = async () => {
  const invite = await of(ana).nest.createInvite();
  if (!invite.ok) throw new Error(invite.code);
  expect(await of(beto).nest.join(invite.value.code)).toEqual(good);
};
const put = async (who: Person, plan = cook()) => { const id = randomUUID(); expect(await of(who).chores.add(id, plan)).toEqual(good); return id; };
const listOf = async (who: Person) => { const found = await of(who).chores.load(); if (!found.ok) throw new Error(found.code); return found.value; };
const rows = async <T>(sql: string, params: unknown[] = []) => (await base.db.query<T>(sql, params)).rows;

beforeAll(async () => {
  base = await openDatabase();
  await base.db.exec(`create schema net; create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ select 1::bigint $$;`);
});
beforeEach(async () => {
  await base.db.exec('delete from auth.users; delete from public.nests');
  ana = (await base.signUp('Ana'))!; beto = (await base.signUp('Beto'))!; spy = (await base.signUp('Espia'))!;
});

describe('los oficios', () => {
  it('los dos ven y cambian la misma lista, y un reintento no la duplica', async () => {
    await pair();
    const plan = cook({ days: [0, 2, 6], startsAt: '17:30' }), id = await put(ana, plan);
    expect(await of(ana).chores.add(id, plan)).toEqual(good);
    expect(await listOf(beto)).toEqual([{ ...plan, id, lentOn: null, doneOn: null, doneBy: null, thanked: false }]);
    expect(await of(beto).chores.edit(id, cook({ name: 'Hacer la cena', who: beto.id }))).toEqual(good);
    expect(await of(beto).chores.pass(id, { lentOn: TODAY })).toEqual(good);
    expect(await listOf(ana)).toMatchObject([{ name: 'Hacer la cena', who: beto.id, startsAt: null, lentOn: TODAY }]);
    expect(await of(beto).chores.remove(id)).toEqual(good);
    expect(await listOf(ana)).toEqual([]);
  });

  it('nadie de afuera los ve ni los toca', async () => {
    const id = await put(ana), theirs = of(spy).chores;
    expect(await listOf(spy)).toEqual([]);
    expect([await theirs.mark(id, TODAY), await theirs.thank(id), await theirs.pass(id, { who: spy.id, startsOn: TODAY }), await theirs.edit(id, cook({ who: spy.id }))]).toEqual([gone, gone, gone, gone]);
    await theirs.remove(id);
    expect(await listOf(ana)).toMatchObject([{ id, doneOn: null, who: ana.id }]);
    for (const [sql, value] of [[`insert into chores (nest_id, name, icon, days, starts_on) values ($1, 'x', 'olla', 1, '2026-12-28')`, await nestId(ana)], [`update chores set nest_id = $1`, await nestId(ana)], [`update chores set done_by = $1`, ana.id], [`update chores set rings_at = $1::text::timestamptz`, '2026-12-28']]) await expect(base.as(spy, sql!, [value]), sql).rejects.toThrow(/permission denied/);
    await expect(base.as(null, 'select * from chores')).rejects.toThrow(/login_needed/);
  });

  it('no se le puede poner un oficio a alguien de otro nido', async () => {
    const refused = { ok: false }, id = await put(spy, cook({ who: spy.id }));
    expect(await of(spy).chores.add(randomUUID(), cook())).toMatchObject(refused);
    expect(await of(spy).chores.pass(id, { who: ana.id })).toMatchObject(refused);
    expect(await listOf(spy)).toMatchObject([{ who: spy.id }]);
  });

  it('nadie firma por otro ni se da las gracias solo', async () => {
    await pair();
    const id = await put(ana);
    expect(await of(ana).chores.thank(id)).toMatchObject({ ok: false });
    expect(await of(beto).chores.mark(id, TODAY)).toEqual(good);
    expect(await of(ana).chores.mark(id, TODAY)).toEqual(good);
    expect(await listOf(ana)).toMatchObject([{ doneOn: TODAY, doneBy: beto.id }]);
    expect(await of(beto).chores.thank(id)).toMatchObject({ ok: false });
    expect(await of(ana).chores.thank(id)).toEqual(good);
    expect(await listOf(beto)).toMatchObject([{ thanked: true }]);
    expect(await of(beto).chores.mark(id, null)).toEqual(good);
    expect(await listOf(ana)).toMatchObject([{ doneOn: null, doneBy: null, thanked: false }]);
  });

  it('al enlazarse se juntan, y al irse se quedan en el nido a nombre de quien sigue', async () => {
    await put(ana); await put(beto, cook({ name: 'Planchar', who: beto.id }));
    await pair();
    expect((await listOf(ana)).map(({ name, who }) => [name, who])).toEqual([['Cocinar', ana.id], ['Planchar', beto.id]]);
    expect(await of(beto).nest.leave()).toEqual(good);
    expect([(await listOf(ana)).map(({ who }) => who), await listOf(beto)]).toEqual([[ana.id, ana.id], []]);
  });

  it('al borrar una cuenta, sus oficios le quedan a la pareja', async () => {
    await pair();
    const id = await put(beto, cook({ who: beto.id }));
    await of(beto).chores.mark(id, TODAY);
    await base.as(beto, 'select delete_account()');
    expect(await listOf(ana)).toMatchObject([{ who: ana.id, doneBy: null }]);
  });

  it('rechaza datos con trampa y pone topes', async () => {
    const add = (part: string) => `insert into chores (name, icon, days, starts_on) values (${part})`;
    const bad = [add(`' ', 'olla', 1, '2026-12-28'`), add(`'${'a'.repeat(41)}', 'olla', 1, '2026-12-28'`), add(`'x', '<b>', 1, '2026-12-28'`), add(`'x', 'olla', 0, '2026-12-28'`), add(`'x', 'olla', 128, '2026-12-28'`), add(`'x', 'olla', 1, '1900-01-01'`), add(`'x', 'olla', 1, 'infinity'`)];
    for (const sql of bad) await expect(base.as(ana, sql), sql).rejects.toThrow(/check constraint/);
    await expect(base.as(ana, `insert into chores (name, icon, days, starts_on) select 'x', 'olla', 1, '2026-12-28' from generate_series(1, 51)`)).rejects.toThrow(/too_many_rows/);
    await base.db.query(`insert into public.chores (nest_id, name, icon, days, starts_on) select $1, 'x', 'olla', 1, '2026-12-28' from generate_series(1, 50)`, [await nestId(ana)]);
    await base.db.query(`insert into public.chores (nest_id, name, icon, days, starts_on) select $1, 'x', 'olla', 1, '2026-12-28' from generate_series(1, 10)`, [await nestId(ana)]);
    expect(await of(ana).chores.add(randomUUID(), cook())).toEqual({ ok: false, code: 'too_many_rows' });
    expect(await of(spy).chores.add(randomUUID(), cook({ who: spy.id }))).toEqual(good);
  });
});

describe('los avisos de los oficios', () => {
  const phone = (who: Person, chores: boolean | null = null) => base.as(who, 'select save_device($1, $2, $3, null, $4)', [`https://web.push.apple.com/${who.id}`, P256DH, AUTH, chores]);
  const ring = () => base.db.exec('select private.ring_alerts()');
  const waiting = () => rows<{ user_id: string; kind: string; title: string; body: string }>('select user_id, kind, title, body from private.alerts order by title');
  const now = async () => (await rows<{ day: string; time: string }>(`select to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD') as day, to_char(now() at time zone 'America/Bogota', 'HH24:MI') as time`))[0]!;
  // Pone la hora del aviso en el minuto que acaba de pasar, como la encontraría el reloj del servidor.
  const arrive = (ago = '1 minute') => base.db.exec(`update public.chores set rings_at = now() - interval '${ago}' where rings_at is not null`);

  it('el servidor y la app siempre le dan el turno a la misma persona', async () => {
    await pair();
    const member = (person: Person, seat: 1 | 2) => ({ userId: person.id, seat, income: 0, birthday: null, bird: { name: 'x', color: 'azul' as const } }), couple: Couple = { me: member(ana, 1), partner: member(beto, 2) };
    const plans = [[0], [5, 6], [0, 2, 4], [1, 2, 3, 5], EVERY].flatMap((days) => [true, false].flatMap((rotates) => [ana.id, beto.id, null].map((who) => cook({ days, rotates, who, startsOn: '2026-11-25' }))));
    for (const plan of plans) await put(ana, plan);
    const chores: Chore[] = await listOf(ana), dates = Array.from({ length: 40 }, (_, i) => addDays('2026-11-23', i));
    await base.db.exec(`update public.chores set lent_on = '2026-12-04'`);
    const found = await rows<{ id: string; day: string; who: string }>(`select c.id, to_char(d.day, 'YYYY-MM-DD') as day, private.chore_turn(c, d.day::date) as who from public.chores c, generate_series('2026-11-23'::date, '2027-01-01'::date, '1 day') as d (day)`);
    expect(found).toHaveLength(plans.length * dates.length);
    for (const { id, day, who } of found) { const chore = chores.find((one) => one.id === id)!; expect(who, `${chore.days} ${chore.rotates} ${day}`).toBe(turnOf({ ...chore, lentOn: '2026-12-04' }, day, couple)); }
  });

  it('a la hora le llega solo a quien le toca, aunque le hayan pasado el turno con la app cerrada', async () => {
    await pair(); await phone(ana); await phone(beto);
    const { day } = await now(), id = await put(ana, cook({ startsAt: '12:00', startsOn: day }));
    expect(await of(ana).chores.pass(id, { who: beto.id, startsOn: day })).toEqual(good);
    await base.db.exec(`update public.chores set rings_at = (('${day}'::date + time '00:00') at time zone 'America/Bogota')`);
    await base.db.exec(`update public.chores set rings_at = now() where rings_at < now() - interval '1 hour'`);
    await ring(); await ring();
    expect(await waiting()).toEqual([{ user_id: beto.id, kind: 'chores', title: 'Te toca: Cocinar', body: 'Al terminar, márcalo en Oficios.' }]);
    expect(await rows('select 1 from public.chores where rings_at > now()')).toHaveLength(1);
  });

  it('los de la misma hora van juntos y lo muy atrasado no sale', async () => {
    await phone(ana);
    const { day } = await now();
    await put(ana, cook({ startsAt: '12:00', startsOn: day })); await put(ana, cook({ name: 'Barrer', startsAt: '12:00', startsOn: day }));
    await arrive(); await ring();
    expect(await waiting()).toEqual([{ user_id: ana.id, kind: 'chores', title: 'Te tocan 2 oficios', body: 'Barrer, Cocinar. Al terminar, márcalo en Oficios.' }]);
    await base.db.exec('delete from private.alerts');
    await arrive('90 minutes'); await ring();
    expect(await waiting()).toEqual([]);
    expect(await rows('select 1 from public.chores where rings_at > now()')).toHaveLength(2);
  });

  it('lo que ya se hizo hoy no avisa hoy, y sin hora no avisa nunca', async () => {
    const { day } = await now(), id = await put(ana, cook({ startsAt: '23:59', startsOn: day })), silent = await put(ana, cook({ name: 'Barrer', startsOn: day }));
    const ringOf = async (one: string) => (await rows<{ day: string | null }>(`select to_char(rings_at at time zone 'America/Bogota', 'YYYY-MM-DD') as day from public.chores where id = $1`, [one]))[0]!.day;
    expect([await ringOf(id), await ringOf(silent)]).toEqual([day, null]);
    await of(ana).chores.mark(id, day);
    expect(await ringOf(id)).toBe(addDays(day, 1));
    await of(ana).chores.mark(id, null);
    expect(await ringOf(id)).toBe(day);
  });

  it('cada quien los apaga en su celular, y nadie los inventa ni los borra', async () => {
    await pair(); await phone(ana, false); await phone(beto);
    const { day } = await now(), id = await put(ana, cook({ startsAt: '12:00', startsOn: day, rotates: false }));
    await arrive(); await ring();
    expect(await waiting()).toEqual([]);
    await of(ana).chores.edit(id, cook({ startsAt: '12:00', startsOn: day, rotates: false, who: beto.id }));
    await arrive(); await ring();
    const fake = JSON.stringify([{ at: new Date(Date.now() + 3_600_000).toISOString(), kind: 'chores', title: 'Inventado', body: 'x' }]);
    await base.as(beto, 'select save_alerts($1::jsonb)', [fake]); await base.as(beto, `select save_alerts('[]'::jsonb)`);
    expect(await waiting()).toMatchObject([{ user_id: beto.id, title: 'Te toca: Cocinar' }]);
    for (const call of [`private.call_chores()`, `private.chore_due(1::smallint, '2026-12-28')`]) await expect(base.as(ana, `select ${call}`), call).rejects.toThrow(/permission denied/);
  });

  it('si algo falla con los oficios, los demás avisos salen igual', async () => {
    await phone(ana); await put(ana, cook({ startsAt: '12:00' })); await arrive();
    await base.db.exec(`insert into private.alerts (user_id, at, kind, title, body) values ('${ana.id}', now(), 'bills', 'Luz vence hoy', ''); alter table private.alerts add constraint broken check (kind <> 'chores') not valid`);
    try { await ring(); expect(await waiting()).toMatchObject([{ title: 'Luz vence hoy' }]); } finally { await base.db.exec('alter table private.alerts drop constraint broken'); }
  });
});
