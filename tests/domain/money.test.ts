import { describe, expect, it } from 'vitest';
import { checkBill, checkMovement } from '../../src/domain/money/forms';
import { NO_START, balances, billStatus, nextDue, previousDue, type Bill, type Ledger, type Movement } from '../../src/domain/money/ledger';
import { formatMoney, isValidMoney, parseMoney } from '../../src/domain/money/money';
import { leftAfter, monthPage, overview, urgentFirst, type BillState } from '../../src/domain/money/overview';
import { isValidPlan, splitMonth, type MonthPlan } from '../../src/domain/money/split';
import { checkPlan, type Member } from '../../src/domain/nest/nest';

const plan: MonthPlan = { homeAmount: 3_000_000, savingAmount: 1_500_000, splitMode: 'half', splitPercent: 50 };
const incomes = { 1: 3_600_000, 2: 2_400_000 };
const move = (over: Partial<Movement>): Movement => ({ id: 'm', ownerId: 'ana', name: 'x', icon: 'gym', amount: 50_000, flow: 'out', source: 'shared', movedOn: '2026-12-28', billId: null, dueOn: null, goalId: null, household: false, toGoal: false, things: null, ...over });
const book = (movements: Movement[] = [], over: Partial<Ledger> = {}): Ledger => ({ bills: [], movements, start: NO_START, put: {}, ...over });

describe('reparto', () => {
  it('divide lo que sobra según el modo', () => {
    expect(splitMonth(plan, incomes).share).toEqual({ 1: 750_000, 2: 750_000 });
    expect(splitMonth({ ...plan, splitMode: 'proportional' }, incomes).share).toEqual({ 1: 900_000, 2: 600_000 });
    expect(splitMonth({ ...plan, splitMode: 'custom', splitPercent: 30 }, incomes).share).toEqual({ 1: 450_000, 2: 1_050_000 });
  });

  it('nunca crea ni pierde pesos al redondear', () => {
    for (let extra = 0; extra < 200; extra++) for (const splitPercent of [0, 1, 33, 50, 67, 99, 100]) {
      const s = splitMonth({ ...plan, splitMode: 'custom', splitPercent }, { 1: 3_600_000 + extra, 2: 2_400_000 });
      expect(s.share[1] + s.share[2]).toBe(s.leftover);
    }
  });

  it('avisa cuánto falta y no reparte deudas', () => {
    expect(splitMonth(plan, { 1: 1_000_000, 2: 0 })).toMatchObject({ leftover: 0, missing: 3_500_000, share: { 1: 0, 2: 0 } });
  });

  it('sin pareja todo queda para quien está', () => {
    const empty = { ...plan, homeAmount: 0, savingAmount: 0 };
    expect(splitMonth(empty, { 1: 100, 2: null }).share).toEqual({ 1: 100, 2: 0 });
    expect(splitMonth(empty, { 1: null, 2: 100 }).share).toEqual({ 1: 0, 2: 100 });
  });

  it('sin fondo cada quien se queda con su ingreso, en cualquier modo', () => {
    for (const splitMode of ['half', 'proportional', 'custom'] as const) {
      const empty = { ...plan, homeAmount: 0, savingAmount: 0, splitMode, splitPercent: 10 };
      expect(splitMonth(empty, incomes)).toMatchObject({ leftover: 6_000_000, missing: 0, percent: { 1: 60, 2: 40 }, share: incomes });
      expect(splitMonth(empty, { 1: 3_600_000, 2: 0 }).share).toEqual({ 1: 3_600_000, 2: 0 });
    }
    expect(splitMonth({ ...plan, homeAmount: 0 }, incomes).share).toEqual({ 1: 2_250_000, 2: 2_250_000 });
  });

  it('no acepta valores imposibles', () => {
    expect([plan, { ...plan, homeAmount: -1 }, { ...plan, savingAmount: 1.5 }, { ...plan, splitPercent: 101 }, { ...plan, homeAmount: NaN }].map(isValidPlan)).toEqual([true, false, false, false, false]);
  });
});

it('no deja repartir más de lo que entra, pero no frena si falta un ingreso', () => {
  const me: Member = { userId: 'ana', seat: 1, bird: { name: 'Ana', color: 'azul' }, income: 3_600_000, birthday: null }, partner: Member = { ...me, userId: 'beto', seat: 2, income: 2_400_000 };
  const high = { ...plan, homeAmount: 9_000_000 }, clear = { homeAmount: null, savingAmount: null };
  expect(checkPlan(high, { me, partner })).toEqual({ homeAmount: 'plan_too_high', savingAmount: 'plan_too_high' });
  expect(checkPlan({ ...high, savingAmount: 0 }, { me, partner })).toEqual({ ...clear, homeAmount: 'plan_too_high' });
  expect(checkPlan({ ...plan, homeAmount: 4_500_000 }, { me, partner })).toEqual(clear);
  expect(checkPlan(high, { me, partner: null })).toEqual(clear);
  expect(checkPlan(high, { me, partner: { ...partner, income: 0 } })).toEqual(clear);
});

describe('saldos', () => {
  const viewer = { userId: 'ana', seat: 1 } as const;
  it('cada gasto sale de donde se dijo y cada ingreso entra a donde se dijo', () => {
    const list = [move({ amount: 230_000 }), move({ amount: 100_000, flow: 'in' }), move({ amount: 35_000, source: 'own' }), move({ amount: 150_000, source: 'own', flow: 'in' })];
    expect(balances(plan, incomes, book(list), viewer, '2026-12-28')).toEqual({ shared: 2_870_000, saving: 1_500_000, own: 865_000 });
  });
  it('no cuenta otros meses ni la plata propia de la pareja', () => {
    const list = [move({ movedOn: '2026-11-30' }), move({ source: 'own', ownerId: 'beto', household: true })];
    expect(balances(plan, incomes, book(list), viewer, '2026-12-28')).toEqual({ shared: 3_000_000, saving: 1_500_000, own: 750_000 });
  });
  it('lo que sobró o faltó el mes pasado sigue contando', () => {
    expect(balances(plan, incomes, book([], { start: { shared: 180_000, saving: 200_000, own: -45_000 } }), viewer, '2026-12-28')).toEqual({ shared: 3_180_000, saving: 1_700_000, own: 705_000 });
  });
  it('un aporte sale primero de lo de ahorrar y solo el resto toca el hogar', () => {
    const egg = (amount: number, source: 'shared' | 'own' = 'shared') => move({ amount, source, toGoal: true });
    expect(balances(plan, incomes, book([egg(400_000)]), viewer, '2026-12-28')).toEqual({ shared: 3_000_000, saving: 1_100_000, own: 750_000 });
    expect(balances(plan, incomes, book([egg(400_000), egg(1_300_000)]), viewer, '2026-12-28')).toEqual({ shared: 2_800_000, saving: 0, own: 750_000 });
    expect(balances(plan, incomes, book([egg(100_000, 'own')]), viewer, '2026-12-28')).toEqual({ shared: 3_000_000, saving: 1_500_000, own: 650_000 });
  });
});

describe('pagos', () => {
  it('primero lo vencido, luego lo que pidieron ver de primeras', () => {
    const state = (id: string, daysLeft: number, main = false) => ({ id, daysLeft, main }) as BillState;
    expect(urgentFirst([state('vencido', -2), state('hoy', 0), state('gas', 4), state('arriendo', 9, true)]).map(({ id }) => id)).toEqual(['vencido', 'arriendo', 'hoy', 'gas']);
  });

  const bill: Bill = { id: 'luz', ownerId: 'ana', name: 'Luz', icon: 'luz', amount: 140_000, dueDay: 31, personal: false, main: true, createdOn: '2026-12-10' };
  it('acomoda el día 31 a los meses cortos y pasa de año', () => {
    expect(nextDue(31, '2027-02-10')).toBe('2027-02-28');
    expect(nextDue(5, '2026-12-28')).toBe('2027-01-05');
    expect(nextDue(28, '2026-12-28')).toBe('2026-12-28');
    expect([previousDue(31, '2027-03-10'), previousDue(5, '2027-01-03'), previousDue(28, '2026-12-28')]).toEqual(['2027-02-28', '2026-12-05', '2026-11-28']);
  });
  it('es urgente con menos de cinco días y deja de serlo al pagar', () => {
    expect(billStatus(bill, [], '2026-12-27')).toMatchObject({ daysLeft: 4, urgent: true });
    expect(billStatus(bill, [], '2026-12-26')).toMatchObject({ daysLeft: 5, urgent: false });
    expect(billStatus(bill, [move({ billId: 'luz', dueOn: '2026-12-31' })], '2026-12-27')).toMatchObject({ urgent: false });
  });
  it('un pago vencido no desaparece hasta que se paga, pero no inventa deudas de antes', () => {
    expect(billStatus({ ...bill, dueDay: 12 }, [], '2026-12-28')).toMatchObject({ dueOn: '2026-12-12', daysLeft: -16, urgent: true });
    expect(billStatus({ ...bill, dueDay: 12 }, [move({ billId: 'luz', dueOn: '2026-12-12' })], '2026-12-28')).toMatchObject({ dueOn: '2027-01-12', payment: null, urgent: false });
    expect(billStatus({ ...bill, dueDay: 5 }, [], '2026-12-28')).toMatchObject({ dueOn: '2027-01-05' });
  });
  it('cambiar el día de vencimiento no borra lo ya pagado ese mes', () => {
    expect(billStatus({ ...bill, dueDay: 30 }, [move({ id: 'pago', billId: 'luz', dueOn: '2026-12-12' })], '2026-12-28').payment).toMatchObject({ id: 'pago' });
  });
});

describe('resumen del mes', () => {
  const member = (userId: string, seat: 1 | 2, income: number) => ({ userId, seat, income, birthday: null, bird: { name: userId, color: 'azul' as const } });
  const nest = { id: 'nido', me: member('ana', 1, 3_600_000), partner: member('beto', 2, 2_400_000), plan, profile: { fullName: 'Ana', phone: null, birthDate: null, paydays: [], privacy: null } };
  const bill = (id: string, dueDay: number, amount: number, personal = false): Bill => ({ id, ownerId: 'ana', name: id, icon: 'luz', amount, dueDay, personal, main: false, createdOn: '2026-12-01' });
  const bills = [bill('arriendo', 5, 1_400_000), bill('luz', 30, 140_000), bill('gimnasio', 29, 90_000, true)];

  it('lo que vence el otro mes se ve, pero no se descuenta de este', () => {
    const paid = move({ billId: 'arriendo', dueOn: '2026-12-05', amount: 1_400_000, movedOn: '2026-12-05', household: true });
    const { purses, pending } = overview(nest, book([paid], { bills }), '2026-12-28');
    expect(purses.shared).toEqual({ left: 1_600_000, base: 3_000_000, carried: 0, extra: 0, due: 140_000, free: 1_460_000 });
    expect(purses.own).toMatchObject({ left: 750_000, due: 90_000, free: 660_000 });
    expect(pending.map((b) => b.id)).toEqual(['gimnasio', 'luz', 'arriendo']);
  });

  it('un pago del hogar que hizo la pareja de lo suyo no toca mi saldo', () => {
    const hers = move({ billId: 'luz', dueOn: '2026-12-30', source: 'own', ownerId: 'beto', household: true });
    expect(overview(nest, book([hers], { bills }), '2026-12-28')).toMatchObject({ purses: { shared: { left: 3_000_000, due: 1_400_000 }, own: { left: 750_000 } } });
  });

  it('sin fondo se puede llevar la plata propia sola', () => {
    const list = [move({ source: 'own', amount: 200_000 }), move({ source: 'own', flow: 'in', amount: 50_000 }), move({ source: 'own', ownerId: 'beto', amount: 999_999 })];
    const { purses } = overview({ ...nest, plan: { ...plan, homeAmount: 0, savingAmount: 0 } }, book(list), '2026-12-28');
    expect(purses.own).toMatchObject({ base: nest.me.income, left: nest.me.income - 150_000 });
    expect(purses.shared).toMatchObject({ base: 0, left: 0 });
  });

  it('sola en el nido recibe todo, sin importar qué puesto le quedó', () => {
    expect(overview({ ...nest, me: member('ana', 2, 5_000_000), partner: null }, book(), '2026-12-28').purses.own.left).toBe(500_000);
  });

  it('muestra cuánto quedaría sin contar dos veces lo que se está editando', () => {
    const old = move({ id: 'x', amount: 50_000 });
    expect(leftAfter(nest, book([old]), '2026-12-28', { ...old, amount: 80_000 }, 'x').shared).toBe(2_920_000);
    expect(leftAfter(nest, book([old]), '2026-12-28', { ...old, source: 'own' }, 'x').own).toBe(700_000);
    expect(leftAfter(nest, book(), '2026-12-28', { ...old, goalId: 'playa' }, 'nuevo')).toMatchObject({ shared: 3_000_000, saving: 1_450_000 });
  });

  it('el historial separa días y compara con el mes anterior', () => {
    const list = [move({ id: 'a', amount: 10 }), move({ id: 'b', amount: 20, movedOn: '2026-12-20' }), move({ id: 'c', amount: 100, movedOn: '2026-11-20' }), move({ id: 'd', amount: 7, flow: 'in' }), move({ id: 'e', source: 'own', ownerId: 'beto', household: true })];
    expect(monthPage(list, 'shared', 'ana', 2026, 12)).toMatchObject({ spent: 30, extra: 7, change: -70, days: [{ date: '2026-12-28' }, { date: '2026-12-20' }] });
    expect(monthPage(list, 'shared', 'ana', 2026, 11)).toMatchObject({ spent: 100, change: null });
  });
});

it('señala todos los campos que quedaron mal, no solo el primero', () => {
  const draft = { name: ' ', icon: 'gym', amount: 0, flow: 'out' as const, source: 'own' as const, movedOn: '2026-12-29', billId: null, dueOn: null, goalId: null };
  expect(checkMovement(draft, '2026-12-28')).toEqual({ name: 'label_required', amount: 'amount_required', movedOn: 'date_future' });
  expect(checkMovement({ ...draft, name: 'Café #2', amount: 9_000, movedOn: '2026-12-28' }, '2026-12-28')).toEqual({ name: null, amount: null, movedOn: null });
  expect([9_000, 9_001].map((amount) => checkMovement({ ...draft, name: 'Playa', amount, movedOn: '2026-12-28' }, '2026-12-28', 9_000).amount)).toEqual([null, 'over_goal']);
  expect(checkBill({ name: '***', icon: 'gym', amount: 1, dueDay: 32, personal: false, main: false })).toEqual({ name: 'label_invalid', amount: null, dueDay: 'day_required' });
});

it('escribe y lee pesos', () => {
  expect([formatMoney(1_234_567), formatMoney(-500), formatMoney(0)]).toEqual(['$1.234.567', '-$500', '$0']);
  expect([parseMoney('$ 85.000'), parseMoney('abc'), parseMoney('99999999999')]).toEqual([85_000, 0, 999_999_999]);
  expect([isValidMoney(1), isValidMoney(0), isValidMoney(-1), isValidMoney(1.5), isValidMoney(1e9)]).toEqual([true, false, false, false, false]);
});
