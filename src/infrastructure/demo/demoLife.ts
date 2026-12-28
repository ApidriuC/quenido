import type { CalendarGateway, GoalGateway, NoteGateway } from '../../application/ports';
import { addDays, parts, today } from '../../domain/calendar/dates';
import type { NestEvent } from '../../domain/calendar/events';
import type { Goal } from '../../domain/goals/goals';
import type { Note } from '../../domain/notes/notes';
import { fail, ok, done, type Result } from '../../domain/shared/result';
import { PARTNER, type Book } from './demoMoney';

export type Life = { events: NestEvent[]; goals: Goal[]; notes: Note[] };
type Owner = { id: string; life: Life; ledger: Book };
type Row = { id: string };

export const emptyLife = (): Life => ({ events: [], goals: [], notes: [] });

export function createDemoLife(current: () => Owner | null, slow: <T>(value: Result<T>) => Promise<Result<T>>): { calendar: CalendarGateway; goals: GoalGateway; notes: NoteGateway } {
  const read = <T>(look: (life: Life) => T) => { const owner = current(); return owner ? slow(ok(look(owner.life))) : slow<never>(fail('session_expired')); };
  const edit = (change: (life: Life, userId: string) => Partial<Life>) => {
    const owner = current();
    if (!owner) return slow<never>(fail('session_expired'));
    owner.life = { ...owner.life, ...change(owner.life, owner.id) };
    return slow(done);
  };
  const patch = <T extends Row>(list: T[], id: string, change: (row: T) => T) => list.map((row) => (row.id === id ? change(row) : row));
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
  };
}

export function exampleLife(me: string): Life {
  const now = today(), { year } = parts(now), clock = new Date();
  const event = (id: string, title: string, icon: string, startsOn: string, over: Partial<NestEvent> = {}): NestEvent => ({ id, title, icon, kind: 'plan', repeats: 'none', startsOn, startsAt: null, anniversary: false, ...over });
  const yearly = { kind: 'special', repeats: 'year' } as const;
  const goal = (id: string, name: string, saved: number, target: number, monthly: number, accessory: Goal['accessory'], color: string): Goal => ({ id, name, saved, target, monthly, accessory, color });
  const midnight = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate()).getTime(), sinceMidnight = clock.getTime() - midnight;
  const note = (id: string, authorId: string, body: string, at: number, paper: string, keptBy: string | null = null): Note => ({ id, authorId, body, paper, kept: keptBy !== null, keptBy, createdAt: new Date(at).toISOString() });
  const earlier = (part: number) => midnight + sinceMidnight * part, daysAgo = (days: number, hour: number) => midnight - days * 86_400_000 + hour * 3_600_000;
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
  };
}
