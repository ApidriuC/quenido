import type { MoneyGateway } from '../../application/ports';
import { addDays, isoDate, parts, sameMonth, shiftMonth, today, type IsoDate } from '../../domain/calendar/dates';
import { roomLeft, type Goal } from '../../domain/goals/goals';
import { NO_START, belongsTo, nextDue, sumFlow, type Balances, type Bill, type Ledger, type Movement } from '../../domain/money/ledger';
import { done, fail, ok, type ErrorCode, type Result } from '../../domain/shared/result';

export const PARTNER = 'demo-partner';
export type Book = Pick<Ledger, 'bills' | 'movements'> & { opening: Balances | null };
type Owner = { id: string; ledger: Book; life: { goals: Goal[] } };

export const emptyBook = (): Book => ({ bills: [], movements: [], opening: null });

function netBefore(movements: Movement[], userId: string): Balances {
  const month = today().slice(0, 7), old = movements.filter((m) => m.movedOn.slice(0, 7) < month);
  const net = (source: 'shared' | 'own') => { const list = old.filter((m) => belongsTo(m, source, userId)); return sumFlow(list, 'in') - sumFlow(list, 'out'); };
  return { shared: net('shared'), saving: 0, own: net('own') };
}

function read({ id, ledger: { bills, movements, opening } }: Owner): Ledger {
  const past = netBefore(movements, id), put: Record<string, number> = {};
  for (const m of movements) if (m.goalId && sameMonth(m.movedOn, today())) put[m.goalId] = (put[m.goalId] ?? 0) + m.amount;
  return { bills, movements, put, start: opening ? { ...opening, shared: opening.shared + past.shared, own: opening.own + past.own } : NO_START };
}

export function createDemoMoney(current: () => Owner | null, slow: <T>(value: Result<T>) => Promise<Result<T>>): MoneyGateway {
  const refuse = (code: ErrorCode) => slow<never>(fail(code));
  const edit = (change: (ledger: Book, userId: string) => Pick<Ledger, 'bills' | 'movements'>) => {
    const owner = current();
    if (!owner) return refuse('session_expired');
    owner.ledger = { ...owner.ledger, ...change(owner.ledger, owner.id) };
    return slow(done);
  };
  const find = (id: string) => current()?.ledger.movements.find((m) => m.id === id);
  const fill = (goalId: string | null | undefined, more: number) => {
    const life = current()?.life, goal = life?.goals.find((g) => g.id === goalId);
    if (!life || !goal) return true;
    if (more > roomLeft(goal)) return false;
    life.goals = life.goals.map((g) => (g === goal ? { ...g, saved: Math.max(0, g.saved + more) } : g));
    return true;
  };
  return {
    load: () => { const owner = current(); return owner ? slow(ok(read(owner))) : refuse('session_expired'); },
    movementsBetween: (from, to) => slow(ok((current()?.ledger.movements ?? []).filter((m) => m.movedOn >= from && m.movedOn <= to))),
    addMovement(id, draft) {
      if (draft.billId && current()?.ledger.movements.some((m) => m.billId === draft.billId && m.dueOn === draft.dueOn)) return refuse('already_paid');
      if (!fill(draft.goalId, draft.amount)) return refuse('over_goal');
      return edit(({ bills, movements }, ownerId) => ({ bills, movements: [{ ...draft, id, ownerId, household: bills.some((b) => b.id === draft.billId && !b.personal), toGoal: draft.goalId !== null, things: null }, ...movements] }));
    },
    editMovement(id, draft) {
      const old = find(id);
      if (!old) return refuse('not_found');
      if (!fill(old.goalId, draft.amount - old.amount)) return refuse('over_goal');
      return edit(({ bills, movements }, userId) => ({
        bills, movements: movements.map((m) => (m.id === id ? { ...m, ...draft, billId: m.billId, dueOn: m.dueOn, goalId: m.goalId, ownerId: draft.source === 'own' && m.source === 'shared' ? userId : m.ownerId, ...(m.things !== null && (draft.flow === 'in' || draft.icon !== 'mercado') && { things: null, household: false }) } : m)),
      }));
    },
    removeMovement(id) {
      const old = find(id);
      if (old) fill(old.goalId, -old.amount);
      return edit(({ bills, movements }) => ({ bills, movements: movements.filter((m) => m.id !== id) }));
    },
    addBill: (id, draft) => edit(({ bills, movements }, ownerId) => ({ bills: [...bills, { ...draft, id, ownerId, createdOn: today() }], movements })),
    editBill(id, draft) {
      const old = current()?.ledger.bills.find((b) => b.id === id);
      if (old && draft.personal && !old.personal && old.ownerId !== current()?.id) return refuse('not_yours');
      return edit(({ bills, movements }) => ({ bills: bills.map((b) => (b.id === id ? { ...b, ...draft } : b)), movements: movements.map((m) => (m.billId === id ? { ...m, household: !draft.personal } : m)) }));
    },
    removeBill: (id) => edit(({ bills, movements }) => ({ bills: bills.filter((b) => b.id !== id), movements: movements.map((m) => (m.billId === id ? { ...m, billId: null } : m)) })),
  };
}

export function exampleLedger(me: string): Book {
  const now = today(), ago = (days: number): IsoDate => addDays(now, -days);
  const bill = (id: string, name: string, amount: number, dueDay: number, icon: string, over: Partial<Bill> = {}): Bill =>
    ({ id, ownerId: me, name, icon, amount, dueDay, personal: false, main: false, createdOn: now, ...over });
  const move = (id: string, name: string, icon: string, amount: number, movedOn: IsoDate, over: Partial<Movement> = {}): Movement =>
    ({ id, ownerId: me, name, icon, amount, flow: 'out', source: 'own', movedOn, billId: null, dueOn: null, goalId: null, household: false, toGoal: over.goalId !== undefined, things: null, ...over });
  const shared = { source: 'shared' } as const, hers = { ...shared, ownerId: PARTNER }, extra = { flow: 'in' } as const, bought = (things: number, over: Partial<Movement>) => ({ ...over, things, household: true });
  const past = (back: number, id: string, { market, light, outings, eggs }: { market: [number, number]; light: number; outings: [number, number]; eggs: [number, number] }) => {
    const { year, month } = parts(now), at = shiftMonth(year, month, -back), on = (day: number) => isoDate(at.year, at.month, day);
    const paid = (billId: string, day: number, over: Partial<Movement> = shared) => ({ ...over, billId, dueOn: on(day), household: true });
    return [
      move(`${id}1`, 'Arriendo', 'casa', 1_400_000, on(4), paid('b1', 5)), move(`${id}2`, 'Internet', 'internet', 95_000, on(2), paid('b3', 2, hers)), move(`${id}3`, 'Agua', 'agua', 88_000, on(5), paid('b4', 5)),
      move(`${id}4`, 'Gas', 'gas', 44_000, on(8), paid('b5', 8, hers)), move(`${id}5`, 'Luz', 'luz', light, on(27), paid('b2', 28)),
      move(`${id}6`, 'Mercado del mes', 'mercado', market[0], on(16), bought(31, hers)), move(`${id}7`, 'Mercado de la semana', 'mercado', market[1], on(24), bought(9, shared)),
      move(`${id}8`, 'Pizza', 'cena', outings[0], on(12), hers), move(`${id}9`, 'Cine', 'cine', outings[1], on(20), shared),
      move(`${id}e1`, 'Viaje a la playa', 'playa', eggs[0], on(17), { ...hers, goalId: 'g1' }), move(`${id}e2`, 'Apartamento', 'casa', eggs[1], on(18), { ...shared, goalId: 'g4' }),
    ];
  };
  const book: Book = {
    opening: null,
    bills: [
      bill('b1', 'Arriendo', 1_400_000, 5, 'casa', { main: true }), bill('b2', 'Luz', 140_000, 30, 'luz', { main: true }),
      bill('b3', 'Internet', 95_000, 2, 'internet', { main: true }), bill('b4', 'Agua', 90_000, 5, 'agua', { main: true }),
      bill('b5', 'Gas', 45_000, 8, 'gas'), bill('b6', 'Datos móviles Mateo', 45_000, 10, 'celular'),
      bill('b7', 'Datos móviles Lucía', 35_000, 12, 'celular', { ownerId: PARTNER }), bill('b8', 'Mensualidad gimnasio', 90_000, 15, 'gym', { personal: true }),
      bill('b9', 'Televisión', 40_000, 20, 'tv'),
    ],
    movements: [
      move('m1', 'Mercado de la semana', 'mercado', 230_000, ago(1), bought(14, hers)), move('m2', 'Gas', 'gas', 45_000, ago(1), { ...shared, billId: 'b5', dueOn: nextDue(8, now), household: true }),
      move('m3', 'Televisión', 'tv', 40_000, ago(2), { ...hers, billId: 'b9', dueOn: nextDue(20, now), household: true }), move('m4', 'Corte de cabello', 'estrella', 35_000, ago(2)),
      move('m5', 'Almuerzo con amigos', 'cena', 48_000, ago(5)), move('m6', 'Venta de la bici', 'dinero', 150_000, ago(8), extra), move('m7', 'Mercado del mes', 'mercado', 380_000, ago(9), bought(26, shared)),
      move('m8', 'Audífonos', 'musica', 120_000, ago(10)), move('m9', 'Trabajo de fin de semana', 'maletin', 200_000, ago(30), extra), move('m10', 'Camiseta', 'ropa', 65_000, ago(36)),
      move('m15', 'Viaje a la playa', 'playa', 200_000, ago(6), { ...hers, goalId: 'g1' }), move('m16', 'Apartamento', 'casa', 1_000_000, ago(12), { ...shared, goalId: 'g4' }),
      move('m12', 'Salida a cine', 'cine', 42_000, ago(44)), move('m13', 'Regalo de cumpleaños', 'regalo', 80_000, ago(53)), move('m14', 'Videojuego', 'juego', 110_000, ago(71)),
      ...past(1, 'n', { market: [560_000, 130_000], light: 135_000, outings: [112_000, 78_000], eggs: [300_000, 900_000] }), ...past(2, 'o', { market: [610_000, 210_000], light: 117_000, outings: [92_000, 63_000], eggs: [300_000, 700_000] }),
    ],
  };
  const before = netBefore(book.movements, me);
  return { ...book, opening: { shared: 180_000 - before.shared, saving: 0, own: 45_000 - before.own } };
}
