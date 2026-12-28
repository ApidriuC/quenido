import { today, type IsoDate } from '../../domain/calendar/dates';
import { anniversaryOn, checkAnniversary, checkEvent, cleanEvent, type EventDraft } from '../../domain/calendar/events';
import { verdict, type Result } from '../../domain/shared/result';
import type { CalendarGateway, Clock, IdMaker } from '../ports';

export function createCalendarService({ calendar, ids, clock }: { calendar: CalendarGateway; ids: IdMaker; clock: Clock }) {
  return {
    newId: () => ids.next(),
    load: () => calendar.load(),
    async save(id: string, draft: EventDraft, isNew: boolean): Promise<Result> {
      const clean = cleanEvent(draft), valid = verdict(checkEvent(clean));
      if (!valid.ok) return valid;
      return isNew ? calendar.add(id, clean) : calendar.edit(id, clean);
    },
    async saveAnniversary(id: string, date: IsoDate): Promise<Result> {
      const valid = verdict(checkAnniversary(date, today(clock.now())));
      return valid.ok ? calendar.addAnniversary(id, anniversaryOn(date)) : valid;
    },
    remove: (id: string) => calendar.remove(id),
  };
}

export type CalendarService = ReturnType<typeof createCalendarService>;
