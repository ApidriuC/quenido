import { cleanLabel, labelIssue } from '../shared/label';
import { PATTERNS } from '../shared/patterns';
import type { Issues } from '../shared/result';
import { isRealDate, type IsoDate } from './dates';
import type { Repeats } from './recurrence';

export type EventKind = 'plan' | 'special';
export type EventDraft = { title: string; icon: string; kind: EventKind; repeats: Repeats; startsOn: IsoDate; startsAt: string | null };
export type NestEvent = EventDraft & { id: string; anniversary: boolean };

export const FIRST_DAY = '1900-01-01', LAST_DAY = '2099-12-31';

export const anniversaryOn = (startsOn: IsoDate): EventDraft => ({ title: 'Aniversario', icon: 'corazon', kind: 'special', repeats: 'year', startsOn, startsAt: null });
export const checkAnniversary = (date: string, today: IsoDate): Issues => ({ startsOn: !isRealDate(date) || date < FIRST_DAY ? 'day_required' : date > today ? 'date_future' : null });

export const checkEvent = ({ title, startsOn, startsAt }: EventDraft): Issues => ({
  name: labelIssue(title),
  startsOn: isRealDate(startsOn) && startsOn >= FIRST_DAY && startsOn <= LAST_DAY ? null : 'day_required',
  startsAt: startsAt === null || PATTERNS.time.test(startsAt) ? null : 'time_invalid',
});

// Un plan pasa una sola vez y puede tener hora; una fecha especial se repite y dura todo el día.
export const cleanEvent = (draft: EventDraft): EventDraft => ({
  ...draft, title: cleanLabel(draft.title),
  ...(draft.kind === 'plan' ? { repeats: 'none' as const } : { startsAt: null, repeats: draft.repeats === 'none' ? ('year' as const) : draft.repeats }),
});
