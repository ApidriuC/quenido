import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type Database, type Who } from './database';

let base: Database, ana: Who, beto: Who, spy: Who;

const TABLES = ['nests', 'members', 'profiles', 'bills', 'movements', 'events', 'goals', 'notes', 'market_items', 'chores'];
const count = async (who: Who, table: string) => Number((await base.as<{ n: number }>(who, `select count(*) as n from ${table}`)).rows[0]!.n);
const invite = async (who: Who) => (await base.as<{ code: string }>(who, 'select * from create_invite()', [], { method: 'POST' })).rows[0]!.code;
const join = async (who: Who, code: string) => {
  await base.as(who, 'select join_nest($1)', [code]);
  return (await base.as<{ r: string }>(who, 'select join_result() as r', [], { method: 'GET' })).rows[0]!.r;
};
const pair = async () => expect(await join(beto, await invite(ana))).toBe('joined');
const spend = (who: Who, name: string, source: string) =>
  base.as<{ id: string }>(who, `insert into movements (name, icon, amount, source, moved_on) values ($1, 'mercado', 50000, $2, '2026-12-28') returning id`, [name, source]);

beforeAll(async () => { base = await openDatabase(); });
beforeEach(async () => {
  await base.db.exec('delete from auth.users; delete from public.nests');
  ana = await base.signUp('Ana'); beto = await base.signUp('Beto'); spy = await base.signUp('Espia');
});

describe('alguien sin cuenta', () => {
  it('no puede leer ni ejecutar nada', async () => {
    for (const table of TABLES) await expect(base.as(null, `select * from ${table}`)).rejects.toThrow(/login_needed/);
    const open = await base.db.query(`select has_table_privilege('anon', c.oid, 'select,insert,update,delete') as bad, relname from pg_class c where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind = 'r'`);
    expect(open.rows.filter((r) => (r as { bad: boolean }).bad)).toEqual([]);
    const run = await base.db.query<{ proname: string }>(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and has_function_privilege('anon', oid, 'execute')`);
    expect(run.rows.map((r) => r.proname)).toEqual(['check_request']);
  });

  it('no recibe nido hasta confirmar el correo', async () => {
    const ghost = await base.signUp('Fantasma', false);
    expect(await count(ghost, 'nests')).toBe(0);
    await expect(spend(ghost, 'Nada', 'shared')).rejects.toThrow();
    await base.db.query('update auth.users set email_confirmed_at = now() where id = $1', [ghost!.id]);
    expect(await count(ghost, 'nests')).toBe(1);
  });
});

describe('alguien con cuenta que quiere ver el nido de otros', () => {
  beforeEach(async () => {
    await pair();
    await spend(ana, 'Mercado', 'shared');
    await base.as(ana, `insert into bills (name, icon, amount, due_day) values ('Luz', 'luz', 140000, 30)`);
    await base.as(ana, `insert into events (title, icon, kind, starts_on) values ('Cena', 'cena', 'plan', '2026-12-31')`);
    await base.as(ana, `insert into goals (name, target, color) values ('Playa', 4000000, '#ffd63d')`);
    await base.as(ana, `insert into notes (body, paper) values ('Hola', '#ffe34d')`);
  });

  it('solo ve su propia fila en cada tabla', async () => {
    const seen = Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await count(spy, t)])));
    expect(seen).toEqual({ nests: 1, members: 1, profiles: 1, bills: 0, movements: 0, events: 0, goals: 0, notes: 0, market_items: 0, chores: 0 });
  });

  it('no puede cambiar ni borrar lo ajeno', async () => {
    for (const sql of [`update nests set home_amount = 1`, `update members set bird_name = 'Hackeado'`, `update bills set amount = 1`, `update movements set amount = 1`, `delete from movements`, `delete from goals`, `delete from events`, `delete from notes`, `delete from bills`]) await base.as(spy, sql);
    const { rows } = await base.db.query(`select (select count(*)::int from public.movements where amount = 50000) as moves, (select count(*)::int from public.goals) as goals, (select count(*)::int from public.events) as events, (select count(*)::int from public.notes) as notes, (select count(*)::int from public.bills where amount = 140000) as bills, (select count(*)::int from public.members where bird_name = 'Hackeado') as birds`);
    expect(rows[0]).toEqual({ moves: 1, goals: 1, events: 1, notes: 1, bills: 1, birds: 1 });
  });

  it('no puede meter datos en un nido ajeno ni firmar por otra persona', async () => {
    const { rows } = await base.db.query<{ nest_id: string }>('select nest_id from public.members where user_id = $1', [ana!.id]);
    await expect(base.as(spy, `insert into notes (nest_id, body, paper) values ($1, 'x', '#ffe34d')`, [rows[0]!.nest_id])).rejects.toThrow(/permission denied/);
    await expect(base.as(spy, `insert into notes (author_id, body, paper) values ($1, 'x', '#ffe34d')`, [ana!.id])).rejects.toThrow(/permission denied/);
    await expect(base.as(spy, `update members set nest_id = $1`, [rows[0]!.nest_id])).rejects.toThrow(/permission denied/);
    await expect(base.as(spy, `insert into members (user_id, nest_id, seat, bird_name) values ($1, $2, 2, 'x')`, [spy!.id, rows[0]!.nest_id])).rejects.toThrow(/permission denied/);
  });

  it('no puede pagar ni consultar un pago ajeno por su identificador', async () => {
    const { rows } = await base.db.query<{ id: string }>('select id from public.bills');
    await expect(base.as(spy, `insert into movements (name, icon, amount, moved_on, bill_id, due_on) values ('Luz', 'luz', 1, '2026-12-28', $1, '2026-12-30')`, [rows[0]!.id])).rejects.toThrow(/bill_not_found/);
    const goal = await base.db.query<{ id: string }>('select id from public.goals');
    await expect(base.as(spy, `insert into movements (name, icon, amount, moved_on, goal_id) values ('Playa', 'playa', 1, '2026-12-28', $1)`, [goal.rows[0]!.id])).rejects.toThrow(/foreign key/);
  });

  it('no puede leer las tablas internas', async () => {
    for (const table of ['private.invites', 'private.join_attempts', 'private.request_counts', 'private.budgets', 'auth.users']) await expect(base.as(spy, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    for (const call of ['new_code()', `left_before(null, null, '2026-12-01')`, 'note_budget(null)']) await expect(base.as(spy, `select private.${call}`)).rejects.toThrow(/permission denied/);
  });
});

describe('lo mío es solo mío', () => {
  beforeEach(pair);

  it('la pareja no ve ni toca los gastos ni los pagos propios', async () => {
    await spend(ana, 'Regalo sorpresa', 'own');
    await base.as(ana, `insert into bills (name, icon, amount, due_day, personal) values ('Gimnasio', 'gym', 90000, 15, true)`);
    expect(await count(beto, 'movements')).toBe(0);
    expect(await count(beto, 'bills')).toBe(0);
    await base.as(beto, `update movements set source = 'shared'`); await base.as(beto, 'delete from movements');
    expect(await count(ana, 'movements')).toBe(1);
    const bill = await base.db.query<{ id: string }>('select id from public.bills');
    await expect(base.as(beto, `insert into movements (name, icon, amount, moved_on, bill_id, due_on) values ('x', 'gym', 1, '2026-12-28', $1, '2027-01-15')`, [bill.rows[0]!.id])).rejects.toThrow(/bill_not_found/);
  });

  it('un pago del hogar hecho con plata propia sí se ve, pero solo lo cambia quien lo hizo', async () => {
    const { rows } = await base.as<{ id: string }>(ana, `insert into bills (name, icon, amount, due_day) values ('Agua', 'agua', 90000, 5) returning id`);
    const pay = (who: Who) => base.as(who, `insert into movements (name, icon, amount, source, moved_on, bill_id, due_on) values ('Agua', 'agua', 90000, 'own', '2026-12-28', $1, '2027-01-05')`, [rows[0]!.id]);
    await pay(ana);
    expect(await count(beto, 'movements')).toBe(1);
    await base.as(beto, 'delete from movements');
    expect(await count(ana, 'movements')).toBe(1);
    await expect(pay(beto)).rejects.toThrow(/unique/);
  });

  it('los datos personales no se comparten', async () => {
    await base.as(ana, `update profiles set phone = '3000000000', birth_date = '1997-03-12'`);
    expect((await base.as(beto, 'select * from profiles')).rows).toHaveLength(1);
    expect((await base.as<{ phone: null }>(beto, 'select * from profiles')).rows[0]!.phone).toBeNull();
    const seen = await base.as<{ birthday: string }>(beto, 'select * from members where user_id = $1', [ana!.id]);
    expect(seen.rows[0]!.birthday).toBe('03-12');
    expect(JSON.stringify(seen.rows)).not.toContain('1997');
    expect((await base.as(spy, 'select * from members where birthday is not null')).rows).toEqual([]);
    await expect(base.as(beto, `update members set birthday = '01-01'`)).rejects.toThrow(/permission denied/);
    await base.as(ana, 'update profiles set birth_date = null');
    expect((await base.as(beto, 'select * from members where birthday is not null')).rows).toEqual([]);
  });

  it('nadie marca un gasto como pago del hogar por su cuenta', async () => {
    await expect(base.as(ana, `insert into movements (name, icon, amount, source, moved_on, household) values ('x', 'gym', 1, 'own', '2026-12-28', true)`)).rejects.toThrow(/permission denied/);
  });
});

describe('el código de la pareja', () => {
  it('tiene la forma esperada, no se guarda y sirve una sola vez', async () => {
    const code = await invite(ana);
    expect(code).toMatch(/^NIDO-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    const { rows } = await base.db.query('select i::text as raw from private.invites i');
    expect(JSON.stringify(rows)).not.toContain(code.slice(5, 9) + code.slice(10));
    expect(await join(beto, ` ${code.toLowerCase().replaceAll('-', ' ')} `)).toBe('joined');
    expect(await join(spy, code)).toBe('invalid');
  });

  it('se bloquea una hora después de cinco intentos fallidos, aunque luego acierte', async () => {
    const code = await invite(ana), tries: string[] = [];
    for (let i = 0; i < 5; i++) tries.push(await join(spy, `NIDO-0000-000${i}`));
    expect(tries).toEqual(['invalid', 'invalid', 'invalid', 'invalid', 'locked']);
    expect(await join(spy, code)).toBe('locked');
    await base.db.exec(`update private.join_attempts set locked_until = now() - interval '1 second'`);
    expect(await join(spy, code)).toBe('joined');
  });

  it('no suelta el resultado en la misma operación que cuenta el intento', async () => {
    const code = await invite(ana);
    for (const guess of [code, 'NIDO-0000-0000']) {
      const { rows } = await base.as(spy, 'select join_nest($1) as r', [guess]).then((reply) => reply, () => ({ rows: [{ r: 'error' }] }));
      expect(rows).toEqual([{ r: '' }]);
      await base.as(spy, 'select leave_nest()');
    }
    await expect(base.as(spy, `select join_nest('NIDO-0000-0000'), 1 / 0`)).rejects.toThrow(/division/);
    expect((await base.db.query<{ fails: number }>('select fails from private.join_attempts where user_id = $1', [spy!.id])).rows[0]!.fails).toBe(1);
  });

  it('nadie ve el resultado de otra persona', async () => {
    await join(spy, 'NIDO-0000-0000');
    expect((await base.as<{ r: null }>(beto, 'select join_result() as r', [], { method: 'GET' })).rows[0]!.r).toBeNull();
  });

  it('no se salta el bloqueo enlazándose con otra cuenta propia', async () => {
    const second = await base.signUp('Espia2');
    for (let i = 0; i < 4; i++) await join(spy, `NIDO-0000-000${i}`);
    expect(await join(spy, await invite(second))).toBe('joined');
    await base.as(spy, 'select leave_nest()');
    expect(await join(spy, 'NIDO-0000-0009')).toBe('locked');
  });

  it('vence, no admite el propio y no deja entrar a una tercera persona', async () => {
    const code = await invite(ana);
    expect(await join(ana, code)).toBe('own_code');
    await base.db.exec(`update private.invites set expires_at = now() - interval '1 second'`);
    expect(await join(beto, code)).toBe('invalid');
    await pair();
    await expect(invite(ana)).rejects.toThrow(/nest_full/);
    expect(await join(beto, await invite(spy))).toBe('already_paired');
    expect((await base.db.query('select 1 from public.members m join public.members n using (nest_id) where m.user_id = $1', [ana!.id])).rows).toHaveLength(2);
  });
});

describe('el correo confirmado crea un solo nido', () => {
  it('y descarta la contraseña que otra persona puso antes de confirmar', async () => {
    const secret = async (who: Who) => (await base.db.query<{ p: string | null }>('select encrypted_password as p from auth.users where id = $1', [who!.id])).rows[0]!.p;
    const victim = await base.signUp('Victima', false);
    expect(await secret(victim)).toBe('primera');
    await base.db.query('update auth.users set email_confirmed_at = now() where id = $1', [victim.id]);
    expect(await secret(victim)).toBeNull();
    await base.db.query(`update auth.users set encrypted_password = 'propia' where id = $1`, [victim.id]);
    await base.db.query('update auth.users set email_confirmed_at = now() where id = $1', [victim.id]);
    expect(await secret(victim)).toBe('propia');
  });

  it('y deja guardar la primera contraseña una sola vez, cifrada y solo la propia', async () => {
    const secret = async (who: Who) => (await base.db.query<{ p: string | null }>('select encrypted_password as p from auth.users where id = $1', [who!.id])).rows[0]!.p;
    const save = (who: Who, password: string) => base.as(who, 'select set_first_password($1)', [password]);
    const fresh = await base.signUp('Nueva', false);
    await expect(save(fresh, 'M4rtes-de-lluvia')).rejects.toThrow(/password_set/);
    await base.db.query('update auth.users set email_confirmed_at = now() where id = $1', [fresh.id]);
    for (const weak of ['corta1', 'solo-letras-largas', '12345678901234', `a1${'x'.repeat(80)}`]) await expect(save(fresh, weak)).rejects.toThrow(/weak_password/);
    await save(fresh, 'M4rtes-de-lluvia');
    const stored = await secret(fresh);
    expect(stored).toMatch(/^\$2a\$10\$/);
    expect((await base.db.query('select extensions.crypt($1, $2) = $2 as same', ['M4rtes-de-lluvia', stored])).rows).toEqual([{ same: true }]);
    await expect(save(fresh, 'Otra-clave-2026')).rejects.toThrow(/password_set/);
    await expect(save(ana, 'Otra-clave-2026')).rejects.toThrow(/password_set/);
    await expect(save(null, 'Otra-clave-2026')).rejects.toThrow(/login_needed/);
    expect(await secret(fresh)).toBe(stored);
    expect(await secret(ana)).toBe('primera');
  });

  it('aunque se confirme otra vez o el nombre venga con trampa', async () => {
    const { rows } = await base.db.query<{ id: string }>(`insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ('raro@ejemplo.com', now(), $1), ('vacio@ejemplo.com', now(), '{}') returning id`, [{ full_name: 'x'.repeat(5000), nest_id: 'otro', role: 'admin' }]);
    await base.db.query(`update auth.users set email_confirmed_at = now() + interval '1 day'`);
    for (const who of rows) expect(await count(who, 'members')).toBe(1);
    expect((await base.db.query('select 1 from public.nests')).rows).toHaveLength(5);
  });
});

describe('quitarle cosas a la pareja', () => {
  beforeEach(pair);
  const bill = async (who: Who, personal: boolean) => (await base.as<{ id: string }>(who, `insert into bills (name, icon, amount, due_day, personal) values ('Internet', 'wifi', 90000, 15, $1) returning id`, [personal])).rows[0]!.id;
  const pay = (who: Who, id: string, source = 'own') => base.as(who, `insert into movements (name, icon, amount, source, moved_on, bill_id, due_on) values ('Pago', 'wifi', 90000, $2, '2026-12-28', $1, '2027-01-15')`, [id, source]);

  it('no puede volver suya una factura ajena ni llevarse los pagos al irse', async () => {
    const hers = await bill(ana, false), his = await bill(beto, false);
    await pay(ana, hers); await pay(ana, his);
    await expect(base.as(beto, 'update bills set personal = true where id = $1', [hers])).rejects.toThrow(/not_yours/);
    await base.as(beto, 'update bills set personal = true where id = $1', [his]);
    await base.as(beto, 'select leave_nest()');
    expect([await count(ana, 'bills'), await count(ana, 'movements'), await count(beto, 'movements')]).toEqual([1, 2, 0]);
  });

  it('siempre puede irse, aunque haya vuelto compartido un pago propio', async () => {
    const id = await bill(ana, true);
    await pay(ana, id);
    expect(await count(beto, 'movements')).toBe(0);
    await base.as(ana, 'update bills set personal = false where id = $1', [id]);
    expect(await count(beto, 'movements')).toBe(1);
    await expect(pay(beto, id)).rejects.toThrow(/unique/);
    await base.as(ana, 'select leave_nest()');
    expect([await count(ana, 'movements'), await count(beto, 'movements'), await count(beto, 'bills')]).toEqual([1, 0, 1]);
    expect((await base.as<{ household: boolean }>(ana, 'select household from movements')).rows[0]!.household).toBe(false);
  });

  it('una nota guardada solo la suelta quien la guardó', async () => {
    await base.as(ana, `insert into notes (body, paper) values ('para siempre', '#ffe34d')`);
    await base.as(ana, 'update notes set kept = true');
    await expect(base.as(beto, 'update notes set kept = false')).rejects.toThrow(/not_yours/);
    await base.as(ana, 'update notes set kept = false');
  });
});

describe('separarse y borrar la cuenta', () => {
  it('los pagos personales viajan con su dueño y los del hogar se quedan', async () => {
    const bill = async (who: Who, name: string, personal: boolean) => (await base.as<{ id: string }>(who, `insert into bills (name, icon, amount, due_day, personal) values ($1, 'gym', 90000, 15, $2) returning id`, [name, personal])).rows[0]!.id;
    const pay = (who: Who, id: string) => base.as(who, `insert into movements (name, icon, amount, source, moved_on, bill_id, due_on) values ('Pago', 'gym', 90000, 'own', '2026-12-28', $1, '2027-01-15')`, [id]);
    await pay(beto, await bill(beto, 'Gimnasio', true));
    await pair();
    await pay(beto, await bill(beto, 'Agua', false));
    await base.as(beto, 'select leave_nest()');
    expect((await base.as<{ name: string }>(beto, 'select * from bills')).rows.map((b) => b.name)).toEqual(['Gimnasio']);
    expect((await base.as<{ name: string }>(ana, 'select * from bills')).rows.map((b) => b.name)).toEqual(['Agua']);
    expect(await count(beto, 'movements')).toBe(2);
    expect(await count(ana, 'movements')).toBe(0);
  });

  it('quien se une trae lo suyo, y quien se va se lleva solo lo propio', async () => {
    await spend(beto, 'Lo de Beto', 'own'); await spend(beto, 'Fondo de Beto', 'shared');
    await pair();
    expect(await count(ana, 'movements')).toBe(1);
    await base.as(beto, 'select leave_nest()');
    expect((await base.as<{ name: string }>(beto, 'select * from movements')).rows.map((r) => r.name)).toEqual(['Lo de Beto']);
    expect((await base.as<{ name: string }>(ana, 'select * from movements')).rows.map((r) => r.name)).toEqual(['Fondo de Beto']);
    expect(await count(ana, 'members')).toBe(1);
  });

  it('borrar la cuenta exige haber entrado hace poco y no deja rastro personal', async () => {
    await pair();
    await spend(ana, 'Secreto', 'own'); await spend(ana, 'Mercado', 'shared');
    await expect(base.as(ana, 'select delete_account()', [], { loginAge: 3600 })).rejects.toThrow(/login_again/);
    await base.as(ana, 'select delete_account()');
    const { rows } = await base.db.query(`select name, owner_id from public.movements`);
    expect(rows).toEqual([{ name: 'Mercado', owner_id: null }]);
    expect(await count(beto, 'members')).toBe(1);
    await expect(spend(ana, 'Zombi', 'shared')).rejects.toThrow();
  });
});

describe('demasiadas solicitudes', () => {
  it('corta después de 60 cambios por minuto, solo para quien abusa', async () => {
    for (let i = 0; i < 60; i++) await base.as(spy, `update members set income = ${i}`);
    await expect(base.as(spy, `update members set income = 1`)).rejects.toThrow(/too_many_requests/);
    await expect(base.as(ana, `update members set income = 1`)).resolves.toBeTruthy();
    await base.db.exec(`update private.request_counts set started_at = started_at - interval '1 minute' where span = 'minute'`);
    await expect(base.as(spy, `update members set income = 1`)).resolves.toBeTruthy();
  });

  it('pone tope a cuántas filas caben en un nido', async () => {
    await base.db.query(`insert into public.goals (nest_id, name, target, color) select nest_id, 'Meta', 1, '#ffd63d' from public.members, generate_series(1, 50) where user_id = $1`, [spy!.id]);
    await expect(base.as(spy, `insert into goals (name, target, color) values ('Otra', 1, '#ffd63d')`)).rejects.toThrow(/too_many_rows/);
  });

  it('el tope no revela ni bloquea lo de la pareja, y nadie mete miles de filas de un golpe', async () => {
    await pair();
    const fill = (who: Who, amount: number, personal: boolean) => base.as(who, `insert into bills (name, icon, amount, due_day, personal) select 'Pago', 'gym', 1, 1, $2 from generate_series(1, $1::integer)`, [amount, personal]);
    await expect(fill(beto, 51, false)).rejects.toThrow(/too_many_rows/);
    await fill(ana, 3, true); await fill(beto, 50, false); await fill(beto, 50, false);
    await expect(fill(beto, 1, false)).rejects.toThrow(/too_many_rows/);
    await fill(ana, 1, false);
  });
});

describe('datos con trampa', () => {
  it('rechaza montos, textos y fechas imposibles', async () => {
    const bad = [
      `insert into movements (name, icon, amount, moved_on) values ('x', 'gym', -5, '2026-12-28')`,
      `insert into movements (name, icon, amount, moved_on) values ('x', 'gym', 1000000000, '2026-12-28')`,
      `insert into movements (name, icon, amount, moved_on) values ('   ', 'gym', 1, '2026-12-28')`,
      `insert into movements (name, icon, amount, moved_on) values ('${'a'.repeat(61)}', 'gym', 1, '2026-12-28')`,
      `insert into movements (name, icon, amount, moved_on) values ('x', '<script>', 1, '2026-12-28')`,
      `insert into goals (name, target, saved, color) values ('x', 10, 11, '#ffd63d')`,
      `insert into goals (name, target, color) values ('x', 10, 'url(evil)')`,
      `insert into goals (name, target, monthly, color) values ('x', 10, 11, '#ffd63d')`,
      `update nests set split_percent = 101`,
      `update profiles set phone = '300-000'`,
      `update profiles set payday = 15, second_payday = 32`,
      `update profiles set payday = 31, second_payday = 15`,
      `update profiles set payday = 15, second_payday = 15`,
      `update profiles set payday = null, second_payday = 15`,
    ];
    for (const sql of bad) await expect(base.as(ana, sql), sql).rejects.toThrow(/check constraint/);
  });

  it('no ejecuta lo que venga escrito en un texto', async () => {
    const evil = `'); drop table public.notes; --`;
    await base.as(ana, `insert into notes (body, paper) values ($1, '#ffe34d')`, [evil]);
    expect((await base.as<{ body: string }>(ana, 'select * from notes')).rows[0]!.body).toBe(evil);
    expect(await join(ana, evil)).toBe('invalid');
  });

  it('toda tabla tiene permisos por fila y toda función con poder fija su ruta', async () => {
    const loose = await base.db.query(`select relname from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind = 'r' and not relrowsecurity`);
    expect(loose.rows).toEqual([]);
    const paths = await base.db.query(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and not coalesce(array_to_string(proconfig, ',') like '%search_path=%', false)`);
    expect(paths.rows).toEqual([]);
  });
});

describe('las noticas', () => {
  it('se borran al otro día, menos las guardadas', async () => {
    await pair();
    await base.as(ana, `insert into notes (body, paper) values ('vieja', '#ffe34d'), ('guardada', '#ffe34d'), ('de hoy', '#ffe34d')`);
    await base.db.exec(`update public.notes set created_at = now() - interval '2 days' where body <> 'de hoy'`);
    await base.as(beto, `update notes set kept = true where body = 'guardada'`);
    await base.db.exec('select private.drop_old_notes()');
    expect((await base.as<{ body: string }>(ana, 'select * from notes order by body')).rows.map((r) => r.body)).toEqual(['de hoy', 'guardada']);
    await expect(base.as(beto, `update notes set body = 'cambiada'`)).rejects.toThrow(/permission denied/);
  });
});
