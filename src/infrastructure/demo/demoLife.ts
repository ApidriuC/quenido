import type { CalendarGateway, ChoreGateway, GoalGateway, MarketGateway, NoteGateway, StreakGateway } from '../../application/ports';
import { addDays, parts, today, weekday } from '../../domain/calendar/dates';
import type { NestEvent } from '../../domain/calendar/events';
import type { Chore } from '../../domain/chores/chores';
import type { Goal } from '../../domain/goals/goals';
import { purchaseDraft, type Market, type Thing } from '../../domain/market/market';
import type { Note } from '../../domain/notes/notes';
import { fail, ok, done, type Result } from '../../domain/shared/result';
import { earned, meet, NO_RUN, type Prize, type Run } from '../../domain/streak/streak';
import { PARTNER, type Book } from './demoMoney';

const ARRIVES = 4500;

type Visits = { run: Run; theirs: boolean; nudged: boolean; prizes: Prize[] };
export type Life = { events: NestEvent[]; goals: Goal[]; notes: Note[]; market: Market; chores: Chore[]; streak: Visits };
type Owner = { id: string; life: Life; ledger: Book };
type Row = { id: string };

export const emptyLife = (): Life => ({ events: [], goals: [], notes: [], market: { things: [], budget: 0 }, chores: [], streak: { run: NO_RUN, theirs: false, nudged: false, prizes: [] } });

export function createDemoLife(current: () => Owner | null, slow: <T>(value: Result<T>) => Promise<Result<T>>): { calendar: CalendarGateway; goals: GoalGateway; notes: NoteGateway; market: MarketGateway; chores: ChoreGateway; streak: StreakGateway } {
  const read = <T>(look: (life: Life) => T) => { const owner = current(); return owner ? slow(ok(look(owner.life))) : slow<never>(fail('session_expired')); };
  const edit = (change: (life: Life, userId: string) => Partial<Life>) => {
    const owner = current();
    if (!owner) return slow<never>(fail('session_expired'));
    owner.life = { ...owner.life, ...change(owner.life, owner.id) };
    return slow(done);
  };
  const patch = <T extends Row>(list: T[], id: string, change: (row: T) => T) => list.map((row) => (row.id === id ? change(row) : row));
  const editThings = (change: (things: Thing[], userId: string) => Thing[]) => edit(({ market }, userId) => ({ market: { ...market, things: change(market.things, userId) } }));
  const editChore = (id: string, change: (chore: Chore, userId: string) => Partial<Chore>) => edit(({ chores }, userId) => ({ chores: patch(chores, id, (chore) => ({ ...chore, ...change(chore, userId) })) }));
  const editPrizes = (change: (prize: Prize) => Prize) => edit(({ streak }) => ({ streak: { ...streak, prizes: streak.prizes.map(change) } }));
  const drop = <T extends Row>(list: T[], id: string) => list.filter((row) => row.id !== id);
  return {
    calendar: {
      load: () => read((life) => life.events),
      add: (id, draft) => edit(({ events }) => ({ events: [...drop(events, id), { ...draft, id, anniversary: false }] })),
      addAnniversary: (id, draft) => edit(({ events }) => ({ events: events.some((event) => event.anniversary) ? events : [...events, { ...draft, id, anniversary: true }] })),
      edit: (id, draft) => edit(({ events }) => ({ events: patch(events, id, (event) => ({ ...event, ...draft })) })),
      remove: (id) => edit(({ events }) => ({ events: drop(events, id) })),
    },
    goals: {
      load: () => read((life) => life.goals),
      add: (id, draft) => edit(({ goals }) => ({ goals: [...drop(goals, id), { ...draft, id }] })),
      edit: (id, changes) => edit(({ goals }) => ({ goals: patch(goals, id, (goal) => ({ ...goal, ...changes })) })),
      remove(id) {
        const owner = current();
        if (owner) owner.ledger = { ...owner.ledger, movements: owner.ledger.movements.map((m) => (m.goalId === id ? { ...m, goalId: null } : m)) };
        return edit(({ goals }) => ({ goals: drop(goals, id) }));
      },
    },
    notes: {
      load: (since) => read((life) => life.notes.filter((note) => note.kept || Date.parse(note.createdAt) >= Date.parse(since))),
      add: (id, draft) => edit(({ notes }, authorId) => ({ notes: [{ ...draft, id, authorId, kept: false, keptBy: null, createdAt: new Date().toISOString() }, ...drop(notes, id)] })),
      keep: (id, kept) => edit(({ notes }, userId) => ({ notes: patch(notes, id, (note) => ({ ...note, kept, keptBy: kept ? userId : null })) })),
    },
    market: {
      load: () => read((life) => life.market),
      add: (id, draft) => editThings((things, addedBy) => [...drop(things, id), { ...draft, id, addedBy, got: false }]),
      edit: (id, draft) => editThings((things) => patch(things, id, (thing) => ({ ...thing, ...draft }))),
      mark: (id, got) => editThings((things) => patch(things, id, (thing) => ({ ...thing, got }))),
      remove: (id) => editThings((things) => drop(things, id)),
      buy(id, purchase, ids) {
        const owner = current(), bought = owner?.life.market.things.filter((thing) => ids.includes(thing.id)).length ?? 0;
        if (ids.length && !bought) return slow<never>(fail('already_bought'));
        if (owner) owner.ledger = { ...owner.ledger, movements: [{ ...purchaseDraft(purchase), id, ownerId: owner.id, household: true, toGoal: false, things: bought }, ...owner.ledger.movements] };
        return editThings((things) => things.filter((thing) => !ids.includes(thing.id)));
      },
      saveBudget: (_, budget) => edit(({ market }) => ({ market: { ...market, budget } })),
    },
    chores: {
      load: () => read((life) => life.chores),
      add: (id, plan) => edit(({ chores }) => ({ chores: [...drop(chores, id), { ...plan, id, lentOn: null, doneOn: null, doneBy: null, thanked: false }] })),
      edit: (id, plan) => editChore(id, () => plan),
      mark: (id, on) => editChore(id, (_, userId) => ({ doneOn: on, doneBy: on && userId, thanked: false })),
      pass: (id, turn) => editChore(id, () => turn),
      thank: (id) => editChore(id, () => ({ thanked: true })),
      remove: (id) => edit(({ chores }) => ({ chores: drop(chores, id) })),
    },
    streak: {
      visit() {
        const owner = current(), on = today();
        if (!owner) return slow<never>(fail('session_expired'));
        const { life: { goals, streak: { theirs, nudged, ...was } }, ledger: { movements } } = owner, run = theirs ? meet(was.run, on) : was.run;
        const bills = movements.filter(({ dueOn, movedOn, source, household }) => dueOn && movedOn <= dueOn && (source === 'shared' || household)).length, eggs = goals.filter(({ saved, target }) => saved >= target).length;
        const won = earned({ best: run.best, bills, eggs }).filter((id) => !was.prizes.some((prize) => prize.id === id)).map((id): Prize => ({ id, at: new Date().toISOString(), shown: true, fresh: true }));
        owner.life = { ...owner.life, streak: { run, theirs, nudged, prizes: [...was.prizes, ...won] } };
        return slow(ok({ ...run, on, theirs, nudged, bills, eggs, prizes: owner.life.streak.prizes }));
      },
      show: (id, shown) => editPrizes((prize) => (prize.id === id ? { ...prize, shown } : prize)),
      celebrate: (until) => editPrizes((prize) => (prize.at <= until ? { ...prize, fresh: false } : prize)),
      nudge() {
        const owner = current();
        if (owner) setTimeout(() => { owner.life = { ...owner.life, streak: { ...owner.life.streak, theirs: true } }; }, ARRIVES);
        return edit(({ streak }) => ({ streak: { ...streak, nudged: true } }));
      },
    },
  };
}

export function exampleLife(me: string): Life {
  const now = today(), { year } = parts(now), clock = new Date();
  const event = (id: string, title: string, icon: string, startsOn: string, over: Partial<NestEvent> = {}): NestEvent => ({ id, title, icon, kind: 'plan', repeats: 'none', startsOn, startsAt: null, anniversary: false, ...over });
  const yearly = { kind: 'special', repeats: 'year' } as const;
  const goal = (id: string, name: string, saved: number, target: number, monthly: number, accessory: Goal['accessory'], color: string): Goal => ({ id, name, saved, target, monthly, accessory, color });
  const midnight = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate()).getTime(), sinceMidnight = clock.getTime() - midnight;
  const note = (id: string, authorId: string, body: string, at: number, paper: string, keptBy: string | null = null): Note => ({ id, authorId, body, paper, kept: keptBy !== null, keptBy, createdAt: new Date(at).toISOString() });
  const thing = (id: string, name: string, quantity: string, aisle: Thing['aisle'], addedBy: string, got = false): Thing => ({ id, name, quantity, aisle, addedBy, got });
  const EVERY = [0, 1, 2, 3, 4, 5, 6], from = (...steps: number[]) => steps.map((step) => (weekday(now) + step) % 7).sort((a, b) => a - b);
  const chore = (id: string, name: string, icon: string, days: number[], who: string, startsAt: string, over: Partial<Chore> = {}): Chore => ({ id, name, icon, days, who, startsAt, rotates: true, startsOn: now, lentOn: null, doneOn: null, doneBy: null, thanked: false, ...over });
  const earlier = (part: number) => midnight + sinceMidnight * part, daysAgo = (days: number, hour: number) => midnight - days * 86_400_000 + hour * 3_600_000;
  const past = Array.from({ length: 13 }, (_, i) => addDays(now, i - 13)), rested = addDays(now, -5), prize = (id: Prize['id'], days: number): Prize => ({ id, at: new Date(daysAgo(days, 20)).toISOString(), shown: true, fresh: false });
  return {
    events: [
      event('e1', 'Cena de fin de año', 'cena', `${year}-12-31`, { startsAt: '20:00' }), event('e2', 'Cita de cine', 'cine', addDays(now, 5), { startsAt: '18:30' }),
      event('e3', 'Odontología', 'diente', addDays(now, 9), { startsAt: '10:00' }), event('e4', 'Almuerzo en familia', 'cena', addDays(now, 19), { startsAt: '13:00' }),
      event('e5', 'Navidad', 'navidad', '2000-12-25', yearly), event('e6', 'Aniversario', 'corazon', '2024-02-14', { ...yearly, anniversary: true }),
    ],
    goals: [
      goal('g1', 'Viaje a la playa', 2_600_000, 4_000_000, 300_000, 'playa', '#ffd63d'), goal('g2', 'Cuota de la moto', 1_800_000, 3_000_000, 200_000, 'moto', '#ff8a75'),
      goal('g3', 'Viaje a la nieve', 900_000, 6_000_000, 0, 'nieve', '#8fb0ff'), goal('g4', 'Apartamento', 6_000_000, 30_000_000, 1_000_000, 'casa', '#6fdcbb'),
    ],
    notes: [
      note('n1', PARTNER, 'Sí. Yo pongo las crispetas y tú eliges la película.', earlier(0.9), '#ffe34d', me), note('n2', me, 'Trato hecho. ¿Cine el sábado?', earlier(0.8), '#9fdcff'),
      note('n3', PARTNER, 'Hoy me toca el mercado. Tú encárgate de los abrazos.', earlier(0.7), '#ff9dbd'), note('n4', me, 'Te dejé café listo.', earlier(0.6), '#ffffff'),
      note('n5', PARTNER, '¡Ya casi nace el huevito de la playa!', daysAgo(4, 20), '#a9ead9', me), note('n6', me, 'Gracias por tanto.', daysAgo(8, 21), '#ffe34d', PARTNER),
    ],
    market: {
      budget: 900_000,
      things: [
        thing('t1', 'Bananos', '6', 'fresh', PARTNER, true), thing('t2', 'Tomates', '1 kilo', 'fresh', me), thing('t3', 'Leche deslactosada', '2', 'dairy', PARTNER, true), thing('t4', 'Huevos', '30', 'dairy', me),
        thing('t5', 'Arroz', '2 kilos', 'pantry', PARTNER), thing('t6', 'Café', '', 'pantry', me), thing('t7', 'Papel higiénico', '12', 'cleaning', PARTNER),
      ],
    },
    chores: [
      chore('c1', 'Cocinar', 'olla', EVERY, me, '17:00'), chore('c2', 'Sacar la basura', 'basura', from(0, 2, 5), me, '20:00'), chore('c3', 'Lavar los platos', 'platos', EVERY, PARTNER, '19:30'),
      chore('c4', 'Tender la cama', 'cama', EVERY, PARTNER, '07:00', { doneOn: now, doneBy: PARTNER }), chore('c5', 'Lavar la ropa', 'lavadora', from(4), me, '09:00'),
      chore('c6', 'Barrer y trapear', 'escoba', from(1, 5), me, '10:00'), chore('c7', 'Regar las matas', 'mata', from(2), PARTNER, '08:00', { rotates: false }),
    ],
    streak: { run: { days: 14, best: 14, lastOn: addDays(now, -1), came: past.filter((day) => day !== rested), rests: [rested] }, theirs: false, nudged: false, prizes: [prize('flores', 12), prize('luces', 7), prize('globo', 3)] },
  };
}
