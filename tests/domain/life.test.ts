import { describe, expect, it } from 'vitest';
import { comingUp, itemsOn } from '../../src/domain/calendar/agenda';
import { anniversaryOn, checkAnniversary, checkEvent, cleanEvent, type NestEvent } from '../../src/domain/calendar/events';
import { checkGoal, goalChanges, goalPercent, monthsLeft, suggestedNow, type GoalDraft } from '../../src/domain/goals/goals';
import { checkProfile, cleanPaydays, twicePaid, type Nest, type ProfileForm } from '../../src/domain/nest/nest';
import type { BillState } from '../../src/domain/money/overview';
import { canRelease, checkNote, cleanNote, keptNotes, notesOf, type Note } from '../../src/domain/notes/notes';
import { itemLook } from '../../src/presentation/copy/calendar';

const event = (over: Partial<NestEvent>): NestEvent => ({ id: 'e', title: 'Cine', icon: 'cine', kind: 'plan', repeats: 'none', startsOn: '2027-01-02', startsAt: null, anniversary: false, ...over });

describe('agenda', () => {
  const bill = { id: 'b', name: 'Arriendo', dueDay: 31, createdOn: '2026-12-10' } as BillState;
  const source = { events: [event({ id: 'tarde', startsAt: '18:30' }), event({ id: 'dia' }), event({ id: 'manana', startsAt: '08:00' })], birthdays: [{ who: 'ana', name: 'Ana', day: '02-29' }], paydays: [30], bills: [bill] };

  it('ordena el día por hora y acomoda los días que no existen en ese mes', () => {
    expect(itemsOn(source, '2027-01-02').map((item) => (item.type === 'event' ? item.event.id : item.type))).toEqual(['dia', 'manana', 'tarde']);
    expect(itemsOn(source, '2027-02-28').map((item) => item.type)).toEqual(['birthday', 'payday', 'bill']);
    expect(itemsOn(source, '2028-02-29').map((item) => item.type)).toEqual(['birthday', 'payday', 'bill']);
    expect(itemsOn(source, '2027-02-27')).toEqual([]);
  });

  it('por quincenas marca los dos días, y uno solo si caen juntos', () => {
    const twice = { events: [], birthdays: [], bills: [], paydays: [15, 31] }, days = (month: string, last: number) => Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter((day) => itemsOn(twice, day).length);
    expect([days('2027-01', 31), days('2027-02', 28), days('2027-04', 30)]).toEqual([['2027-01-15', '2027-01-31'], ['2027-02-15', '2027-02-28'], ['2027-04-15', '2027-04-30']]);
    expect(itemsOn({ ...twice, paydays: [30, 31] }, '2027-02-28')).toEqual([{ type: 'payday', times: 2 }]);
  });

  it('cada quincena muestra la mitad del ingreso', () => {
    const note = (income: number, paydays: number[], times = 1) => itemLook({ type: 'payday', times }, { me: { income }, profile: { paydays } } as Nest).note.replaceAll('\u00a0', ' ');
    expect([note(3_600_000, [15, 31]), note(3_600_000, [30]), note(3_600_000, [30, 31], 2), note(0, [15, 31])]).toEqual(['Quincena, $1.800.000', '$3.600.000', '$3.600.000', 'Aún no has puesto tu ingreso']);
  });

  it('no muestra un pago antes de que existiera', () => {
    expect(itemsOn(source, '2026-11-30').map((item) => item.type)).toEqual(['payday']);
    expect(itemsOn(source, '2026-12-31').map((item) => item.type)).toEqual(['bill']);
  });

  it('lo que viene sale en orden y sin lo que ya pasó', () => {
    const events = [event({ id: 'pasado', startsOn: '2026-12-01' }), event({ id: 'especial', kind: 'special', repeats: 'year', startsOn: '2020-12-28' }), event({ id: 'hoy', startsOn: '2026-12-28', startsAt: '20:00' }), event({ id: 'enero' })];
    const list = comingUp({ events, birthdays: [{ who: 'ana', name: 'Ana', day: '12-29' }, { who: 'beto', name: 'Beto', day: '01-01' }] }, '2026-12-28');
    expect(list.map(({ item, daysLeft }) => [item.type === 'event' ? item.event.id : item.type, daysLeft])).toEqual([['especial', 0], ['hoy', 0], ['birthday', 1], ['birthday', 4], ['enero', 5]]);
  });
});

it('una fecha especial dura todo el día y un plan no se repite', () => {
  expect(cleanEvent(event({ title: '  Cine ', repeats: 'week', startsAt: '18:30' }))).toMatchObject({ title: 'Cine', repeats: 'none', startsAt: '18:30' });
  expect(cleanEvent(event({ kind: 'special', repeats: 'none', startsAt: '18:30' }))).toMatchObject({ repeats: 'year', startsAt: null });
  expect(checkEvent(event({}))).toEqual({ name: null, startsOn: null, startsAt: null });
  expect(checkEvent(event({ title: ' ', startsOn: '2027-02-30', startsAt: '24:00' }))).toEqual({ name: 'label_required', startsOn: 'day_required', startsAt: 'time_invalid' });
});

it('el aniversario se repite cada año y no puede ser una fecha que no ha llegado', () => {
  expect(cleanEvent(anniversaryOn('2024-02-14'))).toEqual({ title: 'Aniversario', icon: 'corazon', kind: 'special', repeats: 'year', startsOn: '2024-02-14', startsAt: null });
  expect(['2024-02-14', '2026-12-28', '2026-12-29', '2024-02-30', ''].map((date) => checkAnniversary(date, '2026-12-28').startsOn)).toEqual([null, null, 'date_future', 'day_required', 'day_required']);
});

it('las quincenas son dos días distintos y en orden', () => {
  const form = (paydays: number[]) => ({ fullName: 'Ana Gómez', birdName: '', birdColor: 'azul', phone: '', birthDate: '', income: 0, paydays }) as ProfileForm;
  expect([[], [15], [15, 31], [15, 15]].map((days) => checkProfile(form(days), '2026-12-28').secondPayday)).toEqual([null, null, null, 'paydays_same']);
  expect([cleanPaydays([31, 15]), cleanPaydays([]), cleanPaydays([20])]).toEqual([[15, 31], [], [20]]);
  expect([twicePaid([]), twicePaid([31]), twicePaid([5]), twicePaid([15])]).toEqual([[15, 30], [15, 31], [5, 30], [15, 30]]);
});

describe('metas', () => {
  const goal: GoalDraft = { name: 'Playa', target: 4_000_000, saved: 2_600_000, monthly: 300_000, accessory: 'playa', color: '#ffd63d' };
  it('no llega al 100 % hasta completar todo', () => {
    expect([goalPercent(goal), goalPercent({ saved: 3_999_999, target: 4_000_000 }), goalPercent({ saved: 4_000_000, target: 4_000_000 }), goalPercent({ saved: 0, target: 0 })]).toEqual([65, 99, 100, 0]);
  });
  it('señala cada campo malo', () => {
    expect(checkGoal(goal)).toEqual({ name: null, target: null, saved: null, monthly: null });
    expect(checkGoal({ ...goal, name: '', target: 0 })).toEqual({ name: 'label_required', target: 'amount_required', saved: null, monthly: null });
    expect(checkGoal({ ...goal, saved: 4_000_001, monthly: 4_000_001 })).toEqual({ name: null, target: null, saved: 'saved_too_high', monthly: 'saved_too_high' });
  });
  it('sugiere lo que falta de la cuota del mes, sin pasarse de la meta', () => {
    expect([0, 200_000, 300_000, 900_000].map((put) => suggestedNow(goal, put))).toEqual([300_000, 100_000, 0, 0]);
    expect([suggestedNow({ ...goal, saved: 3_950_000 }, 0), suggestedNow({ ...goal, monthly: 0 }, 0)]).toEqual([50_000, 0]);
    expect([monthsLeft(goal), monthsLeft({ ...goal, monthly: 0 }), monthsLeft({ ...goal, saved: 4_000_000 })]).toEqual([5, null, 0]);
  });
  it('solo manda lo que cambió', () => expect(goalChanges(goal, { ...goal, color: '#8fb0ff' })).toEqual({ color: '#8fb0ff' }));
});

describe('noticas', () => {
  const note = (id: string, createdAt: Date, over: Partial<Note> = {}): Note => ({ id, authorId: 'ana', body: 'Hola', paper: '#ffe34d', kept: false, keptBy: null, createdAt: createdAt.toISOString(), ...over });
  it('al pasar la medianoche solo quedan las guardadas', () => {
    const notes = [note('anoche', new Date(2026, 11, 27, 23, 59)), note('madrugada', new Date(2026, 11, 28, 0, 1)), note('vieja', new Date(2026, 11, 20, 9), { kept: true }), note('hoy', new Date(2026, 11, 28, 9), { kept: true })];
    expect(notesOf(notes, '2026-12-28').map(({ id }) => id)).toEqual(['hoy', 'madrugada']);
    expect(keptNotes(notes).map(({ id }) => id)).toEqual(['hoy', 'vieja']);
  });
  it('solo la suelta quien la guardó', () => {
    const kept = note('a', new Date(), { kept: true, keptBy: 'ana' });
    expect([canRelease(kept, 'ana'), canRelease(kept, 'beto'), canRelease({ ...kept, kept: false }, 'beto'), canRelease({ ...kept, keptBy: null }, 'beto')]).toEqual([true, false, true, true]);
  });
  it('limpia trampas sin dañar emojis ni saltos de línea', () => {
    expect(cleanNote(' Te quiero 👩‍❤️‍👨\n\n\n\n\u202emucho\u0007 ')).toBe('Te quiero 👩‍❤️‍👨\n\nmucho');
    expect(Array.from(cleanNote('💛'.repeat(200)))).toHaveLength(180);
    expect([checkNote({ body: ' \n ', paper: '' }), checkNote({ body: '💛', paper: '' })]).toEqual([{ body: 'note_required' }, { body: null }]);
  });
});
