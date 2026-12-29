import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Alert, AlertGateway } from '../src/application/ports';
import { createReminderService, FIRST_SETTINGS } from '../src/application/reminders/reminderService';
import { hoursBefore, momentOf, toInstant } from '../src/domain/calendar/time';
import type { NestEvent } from '../src/domain/calendar/events';
import type { Chore } from '../src/domain/chores/chores';
import type { Goal } from '../src/domain/goals/goals';
import type { Bill, Movement } from '../src/domain/money/ledger';
import { remindersFor, type Reminder, type ReminderSource } from '../src/domain/reminders/reminders';
import { done } from '../src/domain/shared/result';
import { createMemoryStore } from '../src/infrastructure/storage/memoryStore';
import { reminderText } from '../src/presentation/copy/reminders';
import { listed } from '../src/presentation/copy/words';

const phone = vi.hoisted(() => ({
  setNotificationHandler: vi.fn(), scheduleNotificationAsync: vi.fn(async () => 'id'), cancelAllScheduledNotificationsAsync: vi.fn(async () => undefined), dismissAllNotificationsAsync: vi.fn(async () => undefined),
  getPermissionsAsync: vi.fn(), requestPermissionsAsync: vi.fn(), addNotificationResponseReceivedListener: vi.fn(), getLastNotificationResponse: vi.fn(), clearLastNotificationResponse: vi.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
vi.mock('expo-notifications', () => phone);

const ALL = { bills: true, dates: true, goals: true, notes: true, chores: true, streak: true }, NOW = { date: '2026-12-28', time: '07:00' };
const bill = (over: Partial<Bill> = {}): Bill => ({ id: 'luz', ownerId: 'ana', name: 'Luz', icon: 'luz', amount: 140_000, dueDay: 31, personal: false, main: false, createdOn: '2026-10-01', ...over });
const pay = (billId: string, dueOn: string): Movement => ({ id: `${billId}-${dueOn}`, ownerId: 'ana', name: 'x', icon: 'luz', amount: 1, flow: 'out', source: 'shared', movedOn: '2026-12-20', billId, dueOn, goalId: null, household: false, toGoal: false, things: null });
const event = (over: Partial<NestEvent> = {}): NestEvent => ({ id: 'e', title: 'Cita de cine', icon: 'cine', kind: 'plan', repeats: 'none', startsOn: '2026-12-31', startsAt: null, anniversary: false, ...over });
const goal = (over: Partial<Goal> = {}): Goal => ({ id: 'playa', name: 'Viaje a la playa', target: 4_000_000, saved: 1_000_000, monthly: 300_000, accessory: 'playa', color: '#ffd63d', ...over });
type Parts = { bills?: Bill[]; movements?: Movement[]; put?: Record<string, number>; events?: NestEvent[]; goals?: Goal[]; birthday?: string; chores?: Chore[] };
const source = ({ bills = [], movements = [], put = {}, events = [], goals = [], birthday, chores = [] }: Parts): ReminderSource => ({
  ledger: { bills, movements, put }, events, goals, chores, nest: { me: { userId: 'ana', seat: 1, income: 0, birthday: null, bird: { name: 'Ana', color: 'azul' } }, partner: birthday ? { userId: 'beto', seat: 2, income: 0, birthday, bird: { name: 'Beto', color: 'coral' } } : null },
});
const when = (parts: Parts, now = NOW, choices = ALL) => remindersFor(source(parts), choices, now).map(({ date, time }) => `${date} ${time}`);
const until = (list: string[], last: string) => list.filter((text) => text <= last);

describe('avisos de pagos', () => {
  const paidNovember = [pay('luz', '2026-11-30')];
  it('avisa 3 días antes, el día y al otro día', () => {
    expect(until(when({ bills: [bill()], movements: paidNovember }), '2027-01-27')).toEqual(['2026-12-28 08:00', '2026-12-31 08:00', '2027-01-01 08:00']);
  });
  it('al pagar se calla ese mes y sigue con el próximo', () => {
    expect(when({ bills: [bill()], movements: [...paidNovember, pay('luz', '2026-12-31')] })[0]).toBe('2027-01-28 08:00');
  });
  it('acomoda el 31 a los meses cortos y no avisa vencimientos de antes de crear el pago', () => {
    expect(when({ bills: [bill({ createdOn: '2027-02-01' })] }, { date: '2027-02-01', time: '09:00' }).slice(0, 3)).toEqual(['2027-02-25 08:00', '2027-02-28 08:00', '2027-03-01 08:00']);
  });
  it('ayer venció: avisa hoy una vez, y no insiste después', () => {
    const late = { bills: [bill({ dueDay: 27 })] };
    expect(until(when(late), '2027-01-20')).toEqual(['2026-12-28 08:00']);
    expect(until(when(late, { date: '2026-12-28', time: '08:00' }), '2027-01-20')).toEqual([]);
  });
  it('junta los del mismo día y aparta los propios', () => {
    const bills = [bill(), bill({ id: 'net', name: 'Internet' }), bill({ id: 'regalo', name: 'Regalo de Beto', personal: true })], today = remindersFor(source({ bills }), ALL, NOW).filter(({ date }) => date === '2026-12-28');
    expect(today.map((reminder) => reminderText(reminder))).toEqual([{ title: '2 pagos vencen en 3 días', body: 'Luz e Internet. Míralo en Dinero.' }, { title: 'Un pago tuyo vence en 3 días', body: 'Míralo en Lo mío.' }]);
  });
});

describe('avisos de fechas', () => {
  it('una cita avisa un día y dos horas antes', () => {
    expect(when({ events: [event({ startsAt: '18:30' })] })).toEqual(['2026-12-30 18:30', '2026-12-31 16:30']);
    expect(when({ events: [event({ startsAt: '01:00' })] })).toEqual(['2026-12-30 01:00', '2026-12-30 23:00']);
  });
  it('un plan sin hora avisa el día antes y ese día', () => {
    expect(when({ events: [event()] })).toEqual(['2026-12-30 08:00', '2026-12-31 08:00']);
  });
  it('cumpleaños y aniversario avisan una semana antes y ese día', () => {
    expect(when({ birthday: '01-10' })).toEqual(['2027-01-03 08:00', '2027-01-10 08:00']);
    expect(when({ birthday: '02-29' })).toEqual(['2027-02-21 08:00', '2027-02-28 08:00']);
    const dates = remindersFor(source({ events: [event({ kind: 'special', repeats: 'year', startsOn: '2024-02-14', anniversary: true })] }), ALL, NOW);
    expect(dates.map((reminder) => [reminder.date, reminderText(reminder).title])).toEqual([['2027-02-07', 'En una semana es su aniversario'], ['2027-02-14', '¡Feliz aniversario!']]);
  });
  it('lo de cada semana solo avisa ese día', () => {
    expect(when({ events: [event({ kind: 'special', repeats: 'week', startsOn: '2026-12-01' })] }).slice(0, 2)).toEqual(['2026-12-29 08:00', '2027-01-05 08:00']);
  });
  it('no avisa lo que ya pasó', () => {
    expect(when({ events: [event({ startsOn: '2026-12-27' }), event({ startsOn: '2026-12-28', startsAt: '08:30' })] })).toEqual([]);
  });
});

describe('avisos de huevitos', () => {
  it('avisa una vez, 3 días antes de acabar el mes, solo si falta la cuota', () => {
    expect(when({ goals: [goal()] }).slice(0, 3)).toEqual(['2026-12-28 08:00', '2027-01-28 08:00', '2027-02-25 08:00']);
    expect(when({ goals: [goal()], put: { playa: 300_000 } })[0]).toBe('2027-01-28 08:00');
    expect(when({ goals: [goal({ monthly: 0 }), goal({ id: 'lleno', saved: 4_000_000 })] })).toEqual([]);
  });
});

describe('todos los avisos', () => {
  const full: Parts = {
    bills: Array.from({ length: 31 }, (_, i) => bill({ id: `b${i}`, dueDay: i + 1, amount: 987_654 })), goals: [goal(), goal({ id: 'moto', name: 'Moto' })], birthday: '01-10',
    events: Array.from({ length: 40 }, (_, i) => event({ id: `e${i}`, startsOn: `2027-01-${String((i % 28) + 1).padStart(2, '0')}`, startsAt: '13:00' })),
  };
  it('nunca pasan de lo que guarda el iPhone y quedan los más cercanos, en orden', () => {
    const list = when(full);
    expect([list.length, [...list].sort()]).toEqual([60, list]);
    expect(list[0]! > `${NOW.date} ${NOW.time}`).toBe(true);
  });
  it('cada quien apaga los que no quiere', () => {
    const groups = (choices: typeof ALL) => [...new Set(remindersFor(source(full), choices, NOW).map(({ group }) => group))];
    expect([groups({ ...ALL, bills: false }).includes('bills'), groups({ ...ALL, bills: false, dates: false }), groups({ ...ALL, bills: false, dates: false, goals: false })]).toEqual([false, ['goals'], []]);
  });
  it('en la pantalla bloqueada no salen cifras ni nombres de lo propio', () => {
    const secret = source({ ...full, bills: [...full.bills!, ...[5, 6].map((dueDay) => bill({ id: `s${dueDay}`, name: 'Anillo secreto', personal: true, dueDay }))] });
    for (const reminder of remindersFor(secret, ALL, NOW)) {
      const { title, body } = reminderText(reminder), text = `${title} ${body}`;
      expect(text).not.toMatch(/\$|\d{3}|987|secreto|undefined|null/i);
      expect(title && body).toBeTruthy();
    }
  });
});

it('escribe las listas y las horas como se dicen', () => {
  expect([listed([]), listed(['Luz']), listed(['Luz', 'Agua', 'Gas']), listed(['Luz', 'Internet']), listed(['Moto', 'Hielo'])]).toEqual(['', 'Luz', 'Luz, Agua y Gas', 'Luz e Internet', 'Moto y Hielo']);
  const cita = (startsAt: string): Reminder => ({ group: 'dates', about: 'plan', lead: 'hours', title: 'Cine', startsAt, date: '2027-01-01', time: '10:00' });
  expect([reminderText(cita('13:00')).body, reminderText(cita('11:00')).body].map((text) => text.replaceAll('\u00a0', ' '))).toEqual(['Empieza a la 1:00 p. m.', 'Empieza a las 11:00 a. m.']);
  expect([hoursBefore({ date: '2027-01-01', time: '01:15' }, 2), momentOf(toInstant({ date: '2027-03-05', time: '08:00' }))]).toEqual([{ date: '2026-12-31', time: '23:15' }, { date: '2027-03-05', time: '08:00' }]);
});

describe('avisos de oficios', () => {
  const chore = (id: string, over: Partial<Chore> = {}): Chore => ({ id, name: id, icon: 'olla', days: [0, 1, 2, 3, 4, 5, 6], rotates: true, who: 'ana', startsOn: NOW.date, startsAt: '17:00', lentOn: null, doneOn: null, doneBy: null, thanked: false, ...over });
  const words = (chores: Chore[]) => remindersFor(source({ chores, birthday: '05-21' }), { ...ALL, dates: false }, NOW).map((reminder) => `${reminder.date} ${reminder.time} ${reminderText(reminder).title}`);
  it('solo salen los míos, los próximos siete días', () => {
    expect(words([chore('Cocinar')])).toEqual(['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-03'].map((day) => `${day} 17:00 Te toca: Cocinar`));
    expect(words([chore('Cocinar', { doneOn: NOW.date, doneBy: 'ana' })])[0]).toBe('2026-12-30 17:00 Te toca: Cocinar');
    expect(words([chore('Cocinar', { startsAt: null }), chore('Planchar', { rotates: false, who: 'beto' })])).toEqual([]);
  });
  it('los de la misma hora van juntos', () => {
    const [first] = remindersFor(source({ chores: [chore('Cocinar'), chore('Barrer')] }), ALL, NOW);
    expect(reminderText(first!)).toEqual({ title: 'Te tocan 2 oficios', body: 'Cocinar, Barrer. Al terminar, márcalo en Oficios.' });
  });
  it('no le quitan cupo a los demás', () => {
    const bills = Array.from({ length: 28 }, (_, i) => bill({ id: `b${i}`, dueDay: i + 1 })), count = (group: string) => remindersFor(source({ bills, chores: [chore('Cocinar', { rotates: false })] }), ALL, NOW).filter((reminder) => reminder.group === group).length;
    expect([count('bills'), count('chores')]).toEqual([60, 7]);
  });
});

describe('servicio de avisos', () => {
  const LIVE = { notes: true, chores: true, streak: true }, QUIET = { ...LIVE, notes: false };
  const alert = (title: string) => ({ group: 'bills' as const, daysLeft: 0, personal: false, names: [title], date: '2027-01-01', time: '08:00', title, body: 'x' });
  function setup() {
    const log: string[] = [], state = { broken: false }, store = createMemoryStore();
    const alerts: AlertGateway = {
      permission: async () => 'granted', ask: async () => 'granted', test: async () => done, watch: () => () => undefined,
      async replace(list, { notes, chores }) { log.push(`${list.map(({ title }) => title).join()}${notes ? '' : ' sin noticas'}${chores ? '' : ' sin oficios'}`); if (state.broken) throw new Error('sin permiso'); }, async wipe() { log.push('borrar'); },
    };
    return { log, state, store, service: createReminderService({ alerts, store, clock: { now: () => toInstant(NOW) } }) };
  }
  it('solo reprograma cuando algo cambia, y en orden', async () => {
    const { service, log } = setup();
    void service.sync([alert('luz')], LIVE); void service.sync([alert('luz')], LIVE); void service.sync([alert('agua')], LIVE); void service.clear(); await service.clear();
    expect(log).toEqual(['luz', 'agua', 'borrar']);
    await service.sync([alert('luz')], LIVE); await service.sync([alert('luz')], QUIET); await service.sync([alert('luz')], QUIET);
    expect(log).toEqual(['luz', 'agua', 'borrar', 'luz', 'luz sin noticas']);
  });
  it('los oficios no viajan en la lista, porque los avisa el servidor', async () => {
    const { service, log } = setup();
    await service.sync([alert('luz'), { group: 'chores', names: ['Cocinar'], date: '2027-01-01', time: '17:00', title: 'cocinar', body: 'x' }], { notes: true, chores: false, streak: true });
    expect(log).toEqual(['luz sin oficios']);
  });
  it('si el celular falla, lo vuelve a intentar', async () => {
    const { service, state, log } = setup();
    state.broken = true; await service.sync([alert('luz')], LIVE);
    state.broken = false; await service.sync([alert('luz')], LIVE); await service.sync([alert('luz')], LIVE);
    expect(log).toEqual(['luz', 'luz']);
  });
  it('guarda lo que escogió cada persona y aguanta datos dañados', async () => {
    const { service, store } = setup();
    expect(await service.settings('ana')).toEqual(FIRST_SETTINGS);
    await service.saveSettings('ana', { ...FIRST_SETTINGS, goals: false, offered: true });
    expect([(await service.settings('ana')).goals, (await service.settings('beto')).goals]).toEqual([false, true]);
    await store.write('quenido.reminders.beto', '{"bills":false,"dates":true,"goals":true,"offered":true}');
    expect(await service.settings('beto')).toEqual({ ...FIRST_SETTINGS, bills: false, offered: true });
    await service.forget('ana');
    expect(await service.settings('ana')).toEqual(FIRST_SETTINGS);
    for (const bad of ['{', 'null', '[]', '{"bills":"no","goals":0}']) { await store.write('quenido.reminders.ana', bad); expect(await service.settings('ana')).toEqual(FIRST_SETTINGS); }
  });
});

describe('conexión con el iPhone', () => {
  beforeEach(() => { vi.clearAllMocks(); phone.addNotificationResponseReceivedListener.mockReturnValue({ remove: vi.fn() }); phone.getLastNotificationResponse.mockReturnValue(null); });
  const load = async () => (await import('../src/infrastructure/alerts/phoneAlerts')).createPhoneAlerts(null);
  const tap = (data: unknown) => ({ notification: { request: { content: { data } } } });

  it('programa a la hora exacta y antes borra lo viejo', async () => {
    const alerts = await load(), at = toInstant({ date: '2027-01-01', time: '08:00' }), one: Alert = { at, title: 'Luz vence hoy', body: 'x', group: 'bills' };
    await alerts.replace([one], { notes: true, chores: true, streak: true });
    expect(phone.scheduleNotificationAsync).toHaveBeenCalledWith({ content: { title: 'Luz vence hoy', body: 'x', sound: true, data: { group: 'bills' } }, trigger: { type: 'date', date: at } });
    expect(phone.cancelAllScheduledNotificationsAsync.mock.invocationCallOrder[0]).toBeLessThan(phone.scheduleNotificationAsync.mock.invocationCallOrder[0]!);
  });
  it('al salir borra lo programado y lo que ya se ve', async () => {
    await (await load()).wipe();
    expect([phone.cancelAllScheduledNotificationsAsync, phone.dismissAllNotificationsAsync].map((call) => call.mock.calls.length)).toEqual([1, 1]);
  });
  it('entiende el permiso', async () => {
    const alerts = await load(), answers = [{ granted: true, canAskAgain: true }, { granted: false, canAskAgain: true }, { granted: false, canAskAgain: false }], seen = [];
    for (const answer of answers) { phone.getPermissionsAsync.mockResolvedValueOnce(answer); seen.push(await alerts.permission()); }
    expect(seen).toEqual(['granted', 'unasked', 'denied']);
  });
  it('abre solo secciones conocidas, también si el toque abrió la app', async () => {
    const alerts = await load(), opened: string[] = [];
    phone.getLastNotificationResponse.mockReturnValue(tap({ group: 'dates' }));
    alerts.watch((group) => opened.push(group));
    const listener = phone.addNotificationResponseReceivedListener.mock.calls[0]![0] as (response: unknown) => void;
    for (const data of [{ group: 'bills' }, { group: '/new-password' }, { url: 'https://malo.com' }, undefined]) listener(tap(data));
    expect(opened).toEqual(['dates', 'bills']);
  });
});
