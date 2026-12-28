import { beforeAll, expect, it } from 'vitest';
import { PRIVACY_VERSION } from '../../src/domain/account/privacy';
import { createNestGateway } from '../../src/infrastructure/supabase/nestGateway';
import { openDatabase, type Database } from './database';
import { connect } from './server';

let base: Database;
beforeAll(async () => { base = await openDatabase(); });
const proofs = async (who: { id: string }) => (await base.db.query<{ version: string; fresh: boolean }>(`select version::text, accepted_at > now() - interval '1 minute' as fresh from private.consents where user_id = $1`, [who.id])).rows;

it('la app guarda el permiso con su fecha y lo recuerda', async () => {
  const ana = await base.signUp('Ana'), nest = createNestGateway(connect(base, ana));
  expect(await nest.load(ana.id)).toMatchObject({ value: { profile: { privacy: null } } });
  for (let i = 0; i < 2; i++) expect(await nest.acceptPrivacy(PRIVACY_VERSION)).toEqual({ ok: true });
  expect(await nest.load(ana.id)).toMatchObject({ value: { profile: { privacy: PRIVACY_VERSION } } });
  expect(await proofs(ana)).toEqual([{ version: PRIVACY_VERSION, fresh: true }]);
});

it('nadie puede dar el permiso por otra persona ni inventarlo', async () => {
  const ana = await base.signUp('Ana2'), beto = await base.signUp('Beto2');
  await base.as(beto, `select public.accept_privacy('${PRIVACY_VERSION}')`);
  expect([await proofs(ana), (await proofs(beto)).length]).toEqual([[], 1]);
  await expect(base.as(ana, `update public.profiles set privacy_version = '${PRIVACY_VERSION}' where user_id = '${ana.id}'`)).rejects.toThrow(/permission denied/);
  for (const who of [ana, beto]) await expect(base.as(who, 'select user_id from private.consents')).rejects.toThrow(/permission denied/);
  for (const version of ['null', `'2020-01-01'`, `'2999-01-01'`]) await expect(base.as(ana, `select public.accept_privacy(${version})`)).rejects.toThrow(/not_allowed/);
  await expect(base.as(null, `select public.accept_privacy('${PRIVACY_VERSION}')`)).rejects.toThrow();
});

it('una versión nueva se suma a la anterior y no se puede devolver', async () => {
  const ana = await base.signUp('Ana3'), seen = async () => (await base.db.query<{ v: string }>('select privacy_version::text as v from public.profiles where user_id = $1', [ana.id])).rows[0]!.v;
  await base.db.query(`insert into private.consents (user_id, version) values ($1, '2027-06-01')`, [ana.id]);
  await base.db.query(`update public.profiles set privacy_version = '2027-06-01' where user_id = $1`, [ana.id]);
  await base.as(ana, `select public.accept_privacy('${PRIVACY_VERSION}')`);
  expect([await seen(), (await proofs(ana)).length]).toEqual(['2027-06-01', 2]);
});

it('al borrar la cuenta se borra también la prueba', async () => {
  const ana = await base.signUp('Ana4');
  await base.as(ana, `select public.accept_privacy('${PRIVACY_VERSION}')`);
  await base.as(ana, 'select public.delete_account()');
  expect(await proofs(ana)).toEqual([]);
});

it('solo se borran las cuentas viejas que nadie confirmó', async () => {
  const [fresh, old, mine] = [await base.signUp('Nueva', false), await base.signUp('Olvidada', false), await base.signUp('Mia')];
  await base.db.query(`update auth.users set created_at = now() - interval '8 days' where id = any($1)`, [[old.id, mine.id]]);
  await expect(base.as(mine, 'select private.drop_unconfirmed()')).rejects.toThrow(/permission denied/);
  await base.db.exec('select private.drop_unconfirmed()');
  const { rows } = await base.db.query<{ id: string }>('select id from auth.users where id = any($1)', [[fresh.id, old.id, mine.id]]);
  expect(rows.map(({ id }) => id).sort()).toEqual([fresh.id, mine.id].sort());
});
