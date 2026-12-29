import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ThingDraft } from '../../src/domain/market/market';
import { createMarketGateway } from '../../src/infrastructure/supabase/marketGateway';
import { createMoneyGateway } from '../../src/infrastructure/supabase/moneyGateway';
import { createNestGateway } from '../../src/infrastructure/supabase/nestGateway';
import { openDatabase, type Database, type Who } from './database';
import { connect } from './server';

type Person = NonNullable<Who>;
let base: Database, ana: Person, beto: Person, spy: Person;

const good = { ok: true }, gone = { ok: false, code: 'not_found' }, rice: ThingDraft = { name: 'Arroz', quantity: '2 kilos', aisle: 'pantry' };
const of = (who: Person) => { const db = connect(base, who); return { market: createMarketGateway(db), money: createMoneyGateway(db), nest: createNestGateway(db) }; };
const nestId = async (who: Person) => (await base.db.query<{ nest_id: string }>('select nest_id from public.members where user_id = $1', [who.id])).rows[0]!.nest_id;
const pair = async () => {
  const invite = await of(ana).nest.createInvite();
  if (!invite.ok) throw new Error(invite.code);
  expect(await of(beto).nest.join(invite.value.code)).toEqual(good);
};
const put = async (who: Person, draft = rice) => { const id = randomUUID(); expect(await of(who).market.add(id, draft)).toEqual(good); return id; };
const listOf = async (who: Person) => { const found = await of(who).market.load(); if (!found.ok) throw new Error(found.code); return found.value; };
const moves = async (who: Person) => { const found = await of(who).money.load('2026-11-01', '2026-12-01'); if (!found.ok) throw new Error(found.code); return found.value.movements; };
const own = { amount: 50_000, source: 'own', movedOn: '2026-12-28' } as const;

beforeAll(async () => { base = await openDatabase(); });
beforeEach(async () => {
  await base.db.exec('delete from auth.users; delete from public.nests');
  ana = (await base.signUp('Ana'))!; beto = (await base.signUp('Beto'))!; spy = (await base.signUp('Espia'))!;
});

describe('el mercado', () => {
  it('los dos ven y cambian la misma lista, y un reintento no la duplica', async () => {
    await pair();
    const id = await put(ana);
    expect(await of(ana).market.add(id, rice)).toEqual(good);
    expect(await listOf(beto)).toEqual({ things: [{ ...rice, id, addedBy: ana.id, got: false }], budget: 0 });
    expect(await of(beto).market.mark(id, true)).toEqual(good);
    expect(await of(beto).market.edit(id, { ...rice, quantity: '3 kilos' })).toEqual(good);
    expect(await of(beto).market.saveBudget(await nestId(beto), 900_000)).toEqual(good);
    expect(await listOf(ana)).toMatchObject({ things: [{ quantity: '3 kilos', got: true }], budget: 900_000 });
    expect(await of(beto).market.remove(id)).toEqual(good);
    expect((await listOf(ana)).things).toEqual([]);
  });

  it('nadie de afuera la ve ni la toca, ni cierra una compra ajena', async () => {
    const id = await put(ana), theirs = of(spy).market;
    expect(await listOf(spy)).toEqual({ things: [], budget: 0 });
    expect([await theirs.mark(id, true), await theirs.edit(id, rice), await theirs.add(id, rice), await theirs.saveBudget(await nestId(ana), 1)]).toEqual([gone, gone, gone, gone]);
    await theirs.remove(id);
    expect(await theirs.buy(randomUUID(), own, [id])).toEqual({ ok: false, code: 'already_bought' });
    expect((await listOf(ana)).things).toMatchObject([{ id, got: false }]);
    await expect(base.as(spy, `insert into market_items (nest_id, name) values ($1, 'x')`, [await nestId(ana)])).rejects.toThrow(/permission denied/);
    await expect(base.as(spy, `insert into market_items (added_by, name) values ($1, 'x')`, [ana.id])).rejects.toThrow(/permission denied/);
    await expect(base.as(spy, `update market_items set nest_id = $1`, [await nestId(ana)])).rejects.toThrow(/permission denied/);
    await expect(base.as(null, `select finish_shopping($1, 1, 'own', '2026-12-28', '{}')`, [randomUUID()])).rejects.toThrow(/login_needed/);
  });

  it('cerrar la compra anota el gasto y saca lo comprado, una sola vez', async () => {
    await pair();
    const [rice1, soap] = [await put(ana), await put(beto, { name: 'Jabón', quantity: '', aisle: 'cleaning' })], id = randomUUID();
    expect(await of(ana).market.buy(id, { ...own, source: 'shared' }, [rice1])).toEqual(good);
    expect(await of(ana).market.buy(id, { ...own, source: 'shared' }, [rice1])).toEqual(good);
    expect(await of(beto).market.buy(randomUUID(), own, [rice1])).toEqual({ ok: false, code: 'already_bought' });
    expect((await listOf(beto)).things.map((thing) => thing.id)).toEqual([soap]);
    expect(await moves(beto)).toMatchObject([{ id, name: 'Mercado', icon: 'mercado', amount: 50_000, source: 'shared', ownerId: ana.id, things: 1, household: true }]);
  });

  it('la compra hecha con lo mío la ve mi pareja, pero no la puede cambiar', async () => {
    await pair();
    const id = randomUUID(), [bought] = [await put(ana)];
    expect(await of(ana).market.buy(id, own, [bought])).toEqual(good);
    const [seen] = await moves(beto);
    expect(seen).toMatchObject({ id, source: 'own', ownerId: ana.id, things: 1 });
    expect(await of(beto).money.editMovement(id, { ...own, name: 'x', icon: 'mercado', flow: 'out', billId: null, dueOn: null, goalId: null })).toEqual(gone);
    await of(beto).money.removeMovement(id);
    expect(await moves(ana)).toHaveLength(1);
    expect(await moves(spy)).toEqual([]);
  });

  it('si esa compra pasa a ser otra cosa, vuelve a ser privada', async () => {
    await pair();
    const id = randomUUID(), draft = { ...own, name: 'Regalo', icon: 'regalo', flow: 'out', billId: null, dueOn: null, goalId: null } as const;
    await of(ana).market.buy(id, own, []);
    expect(await moves(beto)).toHaveLength(1);
    expect(await of(ana).money.editMovement(id, draft)).toEqual(good);
    expect(await moves(beto)).toEqual([]);
    expect(await of(ana).money.editMovement(id, { ...draft, icon: 'mercado' })).toEqual(good);
    expect(await moves(beto)).toEqual([]);
  });

  it('nadie marca un gasto como compra del hogar por su cuenta', async () => {
    await expect(base.as(ana, `insert into movements (name, icon, amount, source, moved_on, things) values ('x', 'mercado', 1, 'own', '2026-12-28', 3)`)).rejects.toThrow(/permission denied/);
    await expect(base.as(ana, `update movements set things = 3`)).rejects.toThrow(/permission denied/);
  });

  it('al enlazarse se juntan las listas, y al irse la lista se queda y las compras propias se vuelven privadas', async () => {
    await put(ana); await put(beto, { name: 'Pan', quantity: '', aisle: 'pantry' });
    await of(beto).market.saveBudget(await nestId(beto), 400_000);
    await pair();
    expect(await listOf(ana)).toMatchObject({ things: [{ name: 'Arroz' }, { name: 'Pan' }], budget: 400_000 });
    await of(ana).market.buy(randomUUID(), own, []); await of(beto).market.buy(randomUUID(), own, []);
    expect([await moves(ana), await moves(beto)].map((list) => list.length)).toEqual([2, 2]);
    expect(await of(beto).nest.leave()).toEqual(good);
    expect([(await listOf(ana)).things.length, (await listOf(beto)).things.length]).toEqual([2, 0]);
    expect([await moves(ana), await moves(beto)]).toMatchObject([[{ ownerId: ana.id, household: false }], [{ ownerId: beto.id, household: false }]]);
  });

  it('al borrar una cuenta la lista se queda sin su nombre', async () => {
    await pair();
    await put(beto); await of(ana).market.buy(randomUUID(), own, []); await of(beto).market.buy(randomUUID(), own, []);
    await base.as(beto, 'select delete_account()');
    expect((await listOf(ana)).things).toMatchObject([{ name: 'Arroz', addedBy: null }]);
    expect(await moves(ana)).toMatchObject([{ ownerId: ana.id, household: false }]);
  });

  it('rechaza datos con trampa y pone topes', async () => {
    const bad = [`insert into market_items (name) values ('  ')`, `insert into market_items (name) values ('${'a'.repeat(41)}')`, `insert into market_items (name, quantity) values ('x', '${'1'.repeat(21)}')`, `insert into market_items (name, aisle) values ('x', 'otro')`, `update nests set market_budget = -1`, `select finish_shopping(gen_random_uuid(), 0, 'own', '2026-12-28', '{}')`, `select finish_shopping(gen_random_uuid(), 1, 'ajeno', '2026-12-28', '{}')`];
    for (const sql of bad) await expect(base.as(ana, sql), sql).rejects.toThrow(/check constraint/);
    await expect(base.as(ana, `select finish_shopping(gen_random_uuid(), 1, 'own', '2026-12-28', (select array_agg(gen_random_uuid()) from generate_series(1, 301)))`)).rejects.toThrow(/too_many_rows/);
    await expect(base.as(ana, `insert into market_items (name) select 'x' from generate_series(1, 51)`)).rejects.toThrow(/too_many_rows/);
    for (let i = 0; i < 6; i++) await base.db.query(`insert into public.market_items (nest_id, name) select $1, 'x' from generate_series(1, 50)`, [await nestId(ana)]);
    expect(await of(ana).market.add(randomUUID(), rice)).toEqual({ ok: false, code: 'too_many_rows' });
    expect(await of(spy).market.add(randomUUID(), rice)).toEqual(good);
  });
});
