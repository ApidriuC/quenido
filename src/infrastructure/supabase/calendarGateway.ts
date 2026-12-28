import type { CalendarGateway } from '../../application/ports';
import type { EventDraft, EventKind, NestEvent } from '../../domain/calendar/events';
import type { Repeats } from '../../domain/calendar/recurrence';
import { done, ok } from '../../domain/shared/result';
import type { Supabase } from './client';
import { addOnce, changeOne, everyRow, quiet } from './request';

type EventRow = { id: string; title: string; icon: string; kind: EventKind; repeats: Repeats; starts_on: string; starts_at: string | null; anniversary: boolean };

const toEvent = (row: EventRow): NestEvent => ({ id: row.id, title: row.title, icon: row.icon, kind: row.kind, repeats: row.repeats, startsOn: row.starts_on, startsAt: row.starts_at?.slice(0, 5) ?? null, anniversary: row.anniversary });
const fromEvent = (d: EventDraft) => ({ title: d.title, icon: d.icon, kind: d.kind, repeats: d.repeats, starts_on: d.startsOn, starts_at: d.startsAt });

export function createCalendarGateway(db: Supabase): CalendarGateway {
  const edit: CalendarGateway['edit'] = (id, draft) => changeOne(db.from('events').update(fromEvent(draft)).eq('id', id).select('id'));
  return {
    async load() {
      const found = await everyRow<EventRow>((from, to) => db.from('events').select('id, title, icon, kind, repeats, starts_on, starts_at, anniversary').order('id').range(from, to).overrideTypes<EventRow[], { merge: false }>());
      return found.ok ? ok(found.value.map(toEvent)) : found;
    },
    add: (id, draft) => addOnce(db.from('events').insert({ id, ...fromEvent(draft) }), () => edit(id, draft)),
    // Si los dos la escriben, queda la primera: la base de datos solo admite una por nido.
    addAnniversary: (id, draft) => addOnce(db.from('events').insert({ id, ...fromEvent(draft), anniversary: true }), async () => done),
    edit,
    remove: (id) => quiet(db.from('events').delete().eq('id', id)),
  };
}
