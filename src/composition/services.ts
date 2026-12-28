import { createAccountService } from '../application/account/accountService';
import { createAttemptGuard } from '../application/account/attemptGuard';
import { createCalendarService } from '../application/calendar/calendarService';
import { createGoalService } from '../application/goals/goalService';
import { createMoneyService } from '../application/money/moneyService';
import { createNestService } from '../application/nest/nestService';
import { createNoteService } from '../application/notes/noteService';
import type { AlertGateway, AuthGateway, CalendarGateway, GoalGateway, MoneyGateway, NestGateway, NoteGateway } from '../application/ports';
import { createReminderService } from '../application/reminders/reminderService';
import type { Practice, Services } from '../application/services';
import { createPhoneAlerts } from '../infrastructure/alerts/phoneAlerts';
import { readOwner, readServerConfig, readSiteKey } from '../infrastructure/config/env';
import { createHumanCheck } from '../infrastructure/human/humanCheck';
import { randomIds } from '../infrastructure/ids/randomIds';
import { createChunkedStore } from '../infrastructure/storage/chunkedStore';
import { deviceVault } from '../infrastructure/storage/deviceVault';
import { createAuthGateway } from '../infrastructure/supabase/authGateway';
import { createCalendarGateway } from '../infrastructure/supabase/calendarGateway';
import { createSupabase } from '../infrastructure/supabase/client';
import { createGoalGateway } from '../infrastructure/supabase/goalGateway';
import { createMoneyGateway } from '../infrastructure/supabase/moneyGateway';
import { createNestGateway } from '../infrastructure/supabase/nestGateway';
import { createNoteGateway } from '../infrastructure/supabase/noteGateway';
import { versions } from '../infrastructure/updates/versions';
import { humanWords } from '../presentation/copy/human';
import { color, font } from '../presentation/theme/theme';

type Gateways = { auth: AuthGateway; nests: NestGateway; money: MoneyGateway; calendar: CalendarGateway; goals: GoalGateway; notes: NoteGateway; alerts: AlertGateway; practice: Practice | null };

function connect(): Gateways {
  // En la versión publicada __DEV__ es falso y el modo de práctica ni siquiera queda dentro de la app.
  if (__DEV__ && !process.env.EXPO_PUBLIC_SUPABASE_URL) {
    const { createDemoGateways } = require('../infrastructure/demo/demoGateways') as typeof import('../infrastructure/demo/demoGateways');
    return { ...createDemoGateways(), alerts: createPhoneAlerts(null) };
  }
  const prove = createHumanCheck(readSiteKey(), { ...humanWords, ink: color.ink, paper: color.white, tint: color.blush, heading: font.semibold, body: font.regular });
  const supabase = createSupabase(readServerConfig(), createChunkedStore(deviceVault));
  return {
    auth: createAuthGateway(supabase, prove), nests: createNestGateway(supabase), money: createMoneyGateway(supabase),
    calendar: createCalendarGateway(supabase), goals: createGoalGateway(supabase), notes: createNoteGateway(supabase), alerts: createPhoneAlerts(supabase), practice: null,
  };
}

export function createServices(): Services {
  const { auth, nests, money, calendar, goals, notes, alerts, practice } = connect(), ids = randomIds, clock = { now: () => new Date() }, guard = createAttemptGuard(deviceVault, clock);
  return {
    account: createAccountService({ auth, guard, clock }), nest: createNestService({ nests, guard, clock }), money: createMoneyService({ money, ids, clock }),
    calendar: createCalendarService({ calendar, ids, clock }), goals: createGoalService({ goals, ids }), notes: createNoteService({ notes, ids, clock }),
    reminders: createReminderService({ alerts, store: deviceVault, clock }), versions, owner: readOwner(), practice,
  };
}
