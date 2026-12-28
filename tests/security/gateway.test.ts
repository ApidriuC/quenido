import { randomUUID } from 'node:crypto';
import { beforeAll, expect, it } from 'vitest';
import type { EventDraft } from '../../src/domain/calendar/events';
import type { GoalDraft } from '../../src/domain/goals/goals';
import type { BillDraft, MovementDraft } from '../../src/domain/money/ledger';
import { createCalendarGateway } from '../../src/infrastructure/supabase/calendarGateway';
import { createGoalGateway } from '../../src/infrastructure/supabase/goalGateway';
import { createMoneyGateway } from '../../src/infrastructure/supabase/moneyGateway';
import { createNestGateway } from '../../src/infrastructure/supabase/nestGateway';
import { createNoteGateway } from '../../src/infrastructure/supabase/noteGateway';
import { openDatabase, type Database } from './database';
import { connect } from './server';

let base: Database;
const nestOf = (who: { id: string }) => createNestGateway(connect(base, who)), moneyOf = (who: { id: string }) => createMoneyGateway(connect(base, who));

beforeAll(async () => { base = await openDatabase(); });

it('la app y la base de datos se entienden de principio a fin', async () => {
  const ana = await base.signUp('Ana'), beto = await base.signUp('Beto'), hers = nestOf(ana), his = nestOf(beto);
  expect(await hers.saveBird(ana.id, { name: 'Copito', color: 'menta' })).toEqual({ ok: true });
  expect(await hers.saveIncome(ana.id, 3_600_000)).toEqual({ ok: true });
  expect(await hers.saveProfile(ana.id, { phone: '3000000000', birthDate: '1997-03-12', paydays: [15, 31] })).toEqual({ ok: true });
  expect(await hers.load(ana.id)).toMatchObject({ ok: true, value: { partner: null, me: { bird: { name: 'Copito', color: 'menta' }, income: 3_600_000 }, profile: { fullName: 'Ana', phone: '3000000000', paydays: [15, 31] } } });

  expect(await his.join('00000000')).toEqual({ ok: false, code: 'invite_invalid' });
  const invite = await hers.createInvite();
  if (!invite.ok) throw new Error(invite.code);
  expect(Date.parse(invite.value.expiresAt)).toBeGreaterThan(Date.now());
  expect(await hers.join(invite.value.code)).toEqual({ ok: false, code: 'invite_own' });
  expect(await his.join(invite.value.code)).toEqual({ ok: true });
  expect(await his.load(beto.id)).toMatchObject({ ok: true, value: { me: { seat: 2 }, partner: { userId: ana.id, bird: { name: 'Copito' } }, profile: { fullName: 'Beto', phone: null } } });
  expect(await his.load(beto.id)).toMatchObject({ value: { partner: { birthday: '03-12' }, me: { birthday: null } } });
  expect(await hers.createInvite()).toEqual({ ok: false, code: 'nest_full' });

  expect(await his.saveIncome(ana.id, 1)).toEqual({ ok: true });
  expect(await hers.load(ana.id)).toMatchObject({ value: { me: { income: 3_600_000 } } });

  expect(await his.leave()).toEqual({ ok: true });
  expect(await hers.load(ana.id)).toMatchObject({ value: { partner: null } });
  expect(await his.deleteAccount()).toEqual({ ok: true });
  expect(await his.load(beto.id)).toEqual({ ok: false, code: 'session_expired' });
});

it('la plata se guarda, se comparte y se protege desde la app', async () => {
  const ana = await base.signUp('Ana2'), beto = await base.signUp('Beto2'), hers = moneyOf(ana), his = moneyOf(beto), nest = nestOf(ana), good = { ok: true };
  const invite = await nest.createInvite();
  if (!invite.ok) throw new Error(invite.code);
  await nestOf(beto).join(invite.value.code);
  const home = await nest.load(ana.id);
  if (!home.ok) throw new Error(home.code);
  expect(await nest.savePlan(home.value.id, { homeAmount: 3_000_000, savingAmount: 500_000, splitMode: 'custom', splitPercent: 60 })).toEqual(good);
  expect(await nestOf(beto).load(beto.id)).toMatchObject({ value: { id: home.value.id, plan: { homeAmount: 3_000_000, splitMode: 'custom', splitPercent: 60 } } });

  const light: BillDraft = { name: 'Luz', icon: 'luz', amount: 140_000, dueDay: 30, personal: false, main: true }, lightId = randomUUID(), gymId = randomUUID();
  expect(await hers.addBill(lightId, light)).toEqual(good);
  expect(await hers.addBill(gymId, { ...light, name: 'Gimnasio', personal: true, main: false })).toEqual(good);
  const pay: MovementDraft = { name: 'Luz', icon: 'luz', amount: 138_000, flow: 'out', source: 'shared', movedOn: '2026-12-28', billId: lightId, dueOn: '2026-12-30', goalId: null };
  const coffee: MovementDraft = { ...pay, name: 'Café', icon: 'cafe', amount: 9_000, source: 'own', billId: null, dueOn: null }, coffeeId = randomUUID(), payId = randomUUID();
  expect(await hers.addMovement(coffeeId, coffee)).toEqual(good);
  expect(await his.addMovement(payId, pay)).toEqual(good);
  expect(await hers.addMovement(randomUUID(), pay)).toEqual({ ok: false, code: 'already_paid' });
  expect(await his.addMovement(randomUUID(), { ...pay, billId: gymId })).toEqual({ ok: false, code: 'not_found' });

  const seen = await his.load('2026-11-01', '2026-12-01');
  expect(seen).toMatchObject({ ok: true, value: { bills: [{ id: lightId, ownerId: ana.id, name: 'Luz', dueDay: 30, main: true }], movements: [{ id: payId, ownerId: beto.id, amount: 138_000, movedOn: '2026-12-28', dueOn: '2026-12-30', household: true }] } });
  expect(seen.ok && [seen.value.bills.length, seen.value.movements.length]).toEqual([1, 1]);

  expect(await his.editBill(lightId, { ...light, personal: true })).toEqual({ ok: false, code: 'not_yours' });
  expect(await his.editMovement(coffeeId, { ...coffee, amount: 1 })).toEqual({ ok: false, code: 'not_found' });
  await his.removeMovement(coffeeId);
  const eve = moneyOf(await base.signUp('Eva2'));
  for (const [thief, id] of [[his, coffeeId], [eve, coffeeId], [eve, payId]] as const) expect(await thief.addMovement(id, { ...coffee, amount: 1 })).toEqual({ ok: false, code: 'not_found' });
  expect(await eve.addBill(lightId, { ...light, amount: 1 })).toEqual({ ok: false, code: 'not_found' });
  expect(await eve.addMovement(randomUUID(), pay)).toEqual({ ok: false, code: 'not_found' });
  expect(await eve.load('2026-11-01', '2026-12-01')).toEqual({ ok: true, value: { bills: [], movements: [], start: { shared: 0, saving: 0, own: 0 }, put: {} } });
  expect(await hers.editMovement(payId, { ...pay, amount: 139_000 })).toEqual(good);
  expect(await hers.movementsBetween('2026-12-01', '2026-12-31')).toMatchObject({ value: expect.arrayContaining([expect.objectContaining({ id: payId, amount: 139_000 }), expect.objectContaining({ id: coffeeId, amount: 9_000 })]) });
  expect(await hers.movementsBetween('2026-11-01', '2026-11-30')).toEqual({ ok: true, value: [] });

  expect(await hers.removeBill(lightId)).toEqual(good);
  expect(await his.load('2026-11-01', '2026-12-01')).toMatchObject({ value: { bills: [], movements: [{ id: payId, billId: null }] } });
});

it('reintentar por mala señal no anota dos veces', async () => {
  const ana = await base.signUp('Ana3'), money = moneyOf(ana), id = randomUUID();
  const lunch: MovementDraft = { name: 'Almuerzo', icon: 'cena', amount: 20_000, flow: 'out', source: 'own', movedOn: '2026-12-28', billId: null, dueOn: null, goalId: null };
  expect(await money.addMovement(id, lunch)).toEqual({ ok: true });
  expect(await money.addMovement(id, { ...lunch, amount: 25_000 })).toEqual({ ok: true });
  const saved = await money.load('2026-12-01', '2026-12-01');
  expect(saved.ok && saved.value.movements.map((m) => m.amount)).toEqual([25_000]);
});

it('trae todos los movimientos aunque pasen del máximo por solicitud', async () => {
  const ana = await base.signUp('Ana4');
  for (let i = 0; i < 24; i++) await base.db.query(`insert into movements (nest_id, owner_id, name, icon, amount, source, moved_on) select nest_id, user_id, 'Café', 'cafe', 1, 'own', '2026-12-28' from members, generate_series(1, 50) where user_id = $1`, [ana.id]);
  const all = await moneyOf(ana).load('2026-12-01', '2026-12-01');
  expect(all.ok && all.value.movements.length).toBe(1200);
});

it('fechas, metas y noticas se comparten entre los dos y con nadie más', async () => {
  const [ana, beto, eve] = [await base.signUp('Ana5'), await base.signUp('Beto5'), await base.signUp('Eva5')], good = { ok: true }, gone = { ok: false, code: 'not_found' };
  const of = (who: { id: string }) => { const db = connect(base, who); return { calendar: createCalendarGateway(db), goals: createGoalGateway(db), money: createMoneyGateway(db), notes: createNoteGateway(db) }; };
  const hers = of(ana), his = of(beto), spy = of(eve), since = new Date(Date.now() - 3_600_000).toISOString(), invite = await nestOf(ana).createInvite();
  if (!invite.ok) throw new Error(invite.code);
  await nestOf(beto).join(invite.value.code);

  const date: EventDraft = { title: 'Cine', icon: 'cine', kind: 'plan', repeats: 'none', startsOn: '2027-01-02', startsAt: '18:30' }, dateId = randomUUID();
  expect(await hers.calendar.add(dateId, date)).toEqual(good);
  expect(await his.calendar.load()).toEqual({ ok: true, value: [{ ...date, id: dateId, anniversary: false }] });
  expect(await his.calendar.edit(dateId, { ...date, kind: 'special', repeats: 'month', startsAt: null })).toEqual(good);
  expect(await hers.calendar.add(dateId, date)).toEqual(good);
  expect(await hers.calendar.load()).toEqual({ ok: true, value: [{ ...date, id: dateId, anniversary: false }] });

  const goal: GoalDraft = { name: 'Playa', target: 100_000, saved: 20_000, monthly: 30_000, accessory: 'playa', color: '#ffd63d' }, goalId = randomUUID();
  expect(await hers.goals.add(goalId, goal)).toEqual(good);
  const put: MovementDraft = { name: 'Playa', icon: 'playa', amount: 50_000, flow: 'out', source: 'own', movedOn: '2026-12-28', billId: null, dueOn: null, goalId }, putId = randomUUID();
  expect(await his.money.addMovement(putId, put)).toEqual(good);
  expect(await his.money.addMovement(putId, put)).toEqual(good);
  expect(await hers.goals.edit(goalId, { color: '#8fb0ff' })).toEqual(good);
  expect(await his.goals.load()).toEqual({ ok: true, value: [{ ...goal, id: goalId, saved: 70_000, color: '#8fb0ff' }] });
  expect(await hers.money.addMovement(randomUUID(), put)).toEqual({ ok: false, code: 'over_goal' });
  expect(await hers.money.addMovement(randomUUID(), { ...put, source: 'shared', amount: 30_000 })).toEqual(good);
  expect(await hers.goals.load()).toMatchObject({ value: [{ saved: 100_000 }] });
  expect(await hers.money.load('2026-11-01', '2026-12-01')).toMatchObject({ value: { put: { [goalId]: 80_000 }, movements: [{ source: 'shared', amount: 30_000, goalId, toGoal: true }] } });

  expect(await hers.calendar.addAnniversary(randomUUID(), { ...date, title: 'Aniversario', kind: 'special', repeats: 'year', startsOn: '2024-02-14', startsAt: null })).toEqual(good);
  expect(await his.calendar.addAnniversary(randomUUID(), { ...date, title: 'Aniversario', kind: 'special', repeats: 'year', startsOn: '2024-02-15', startsAt: null })).toEqual(good);
  const special = await his.calendar.load();
  expect(special.ok && special.value.filter((event) => event.anniversary).map((event) => event.startsOn)).toEqual(['2024-02-14']);

  const noteId = randomUUID(), note = { body: 'Te quiero 💛\nmucho', paper: '#ffe34d' };
  expect(await hers.notes.add(noteId, note)).toEqual(good);
  expect(await hers.notes.add(noteId, note)).toEqual(good);
  expect(await his.notes.load(since)).toMatchObject({ value: [{ ...note, id: noteId, authorId: ana.id, kept: false }] });
  expect(await his.notes.keep(noteId, true)).toEqual(good);
  expect(await hers.notes.keep(noteId, false)).toEqual({ ok: false, code: 'note_kept' });
  expect(await hers.notes.load(new Date(Date.now() + 60_000).toISOString())).toMatchObject({ value: [{ id: noteId, keptBy: beto.id }] });

  expect(await spy.calendar.add(dateId, { ...date, title: 'x' })).toEqual(gone);
  expect(await spy.goals.add(goalId, { ...goal, saved: 0 })).toEqual(gone);
  expect(await spy.money.addMovement(randomUUID(), { ...put, amount: 1 })).toMatchObject({ ok: false });
  expect(await spy.notes.add(noteId, note)).toEqual(gone);
  expect(await spy.notes.keep(noteId, false)).toEqual(gone);
  await Promise.all([spy.calendar.remove(dateId), spy.goals.remove(goalId)]);
  expect([await spy.calendar.load(), await spy.goals.load(), await spy.notes.load(since)]).toEqual(Array(3).fill({ ok: true, value: [] }));
  expect([await hers.calendar.load(), await hers.goals.load()]).toMatchObject([{ value: expect.arrayContaining([expect.objectContaining({ title: 'Cine' })]) }, { value: [{ saved: 100_000 }] }]);
  expect([await his.calendar.remove(dateId), await his.goals.remove(goalId)]).toEqual([good, good]);
});
