import { createAccountService } from '../application/account/accountService';
import { createAttemptGuard } from '../application/account/attemptGuard';
import { createCalendarService } from '../application/calendar/calendarService';
import { createChoreService } from '../application/chores/choreService';
import { createGoalService } from '../application/goals/goalService';
import { createHomeService } from '../application/home/homeService';
import { createMarketService } from '../application/market/marketService';
import { createMoneyService } from '../application/money/moneyService';
import { createNestService } from '../application/nest/nestService';
import { createNoteService } from '../application/notes/noteService';
import type { AlertGateway, AuthGateway, CalendarGateway, ChoreGateway, GoalGateway, MarketGateway, MoneyGateway, NestGateway, NoteGateway, StreakGateway } from '../application/ports';
import { createReminderService } from '../application/reminders/reminderService';
import { createSoundService } from '../application/sounds/soundService';
import { createStreakService } from '../application/streak/streakService';
import type { Practice, Services } from '../application/services';
import { createPhoneAlerts } from '../infrastructure/alerts/phoneAlerts';
import { readOwner, readServerConfig, readSiteKey } from '../infrastructure/config/env';
import { connection } from '../infrastructure/connection/connection';
import { createHumanCheck } from '../infrastructure/human/humanCheck';
import { randomIds } from '../infrastructure/ids/randomIds';
import { speaker } from '../infrastructure/sound/speaker';
import { createChunkedStore } from '../infrastructure/storage/chunkedStore';
import { deviceVault } from '../infrastructure/storage/deviceVault';
import { createAuthGateway } from '../infrastructure/supabase/authGateway';
import { createCalendarGateway } from '../infrastructure/supabase/calendarGateway';
import { createChoreGateway } from '../infrastructure/supabase/choreGateway';
import { createSupabase } from '../infrastructure/supabase/client';
import { createGoalGateway } from '../infrastructure/supabase/goalGateway';
import { createMarketGateway } from '../infrastructure/supabase/marketGateway';
import { createMoneyGateway } from '../infrastructure/supabase/moneyGateway';
import { createNestGateway } from '../infrastructure/supabase/nestGateway';
import { createNoteGateway } from '../infrastructure/supabase/noteGateway';
import { createStreakGateway } from '../infrastructure/supabase/streakGateway';
import { versions } from '../infrastructure/updates/versions';
import { humanWords } from '../presentation/copy/human';
import { color, font } from '../presentation/theme/theme';

type Gateways = { auth: AuthGateway; nests: NestGateway; money: MoneyGateway; calendar: CalendarGateway; goals: GoalGateway; notes: NoteGateway; market: MarketGateway; chores: ChoreGateway; streak: StreakGateway; alerts: AlertGateway; practice: Practice | null };

function connect(): Gateways {
  // En la versión publicada __DEV__ es falso y el modo de práctica ni siquiera queda dentro de la app.
  if (__DEV__ && !process.env.EXPO_PUBLIC_SUPABASE_URL) {
    const { createDemoGateways } = require('../infrastructure/demo/demoGateways') as typeof import('../infrastructure/demo/demoGateways');
    return { ...createDemoGateways(), alerts: createPhoneAlerts(null) };
  }
  const prove = createHumanCheck(readSiteKey(), { ...humanWords, ink: color.ink, paper: color.white, tint: color.blush, heading: font.semibold, body: font.regular });
  const { client: supabase, saved } = createSupabase(readServerConfig(), createChunkedStore(deviceVault), connection);
  return {
    auth: createAuthGateway(supabase, saved, connection, prove), nests: createNestGateway(supabase), money: createMoneyGateway(supabase),
    calendar: createCalendarGateway(supabase), goals: createGoalGateway(supabase), notes: createNoteGateway(supabase), market: createMarketGateway(supabase), chores: createChoreGateway(supabase), streak: createStreakGateway(supabase), alerts: createPhoneAlerts(supabase), practice: null,
  };
}

export function createServices(): Services {
  const { auth, nests, money, calendar, goals, notes, market, chores, streak, alerts, practice } = connect(), ids = randomIds, clock = { now: () => new Date() }, guard = createAttemptGuard(deviceVault, clock);
  const nest = createNestService({ nests, guard, clock }), shared = {
    money: createMoneyService({ money, ids, clock }), calendar: createCalendarService({ calendar, ids, clock }), goals: createGoalService({ goals, ids }),
    notes: createNoteService({ notes, store: deviceVault, ids, clock }), market: createMarketService({ market, ids, clock }), chores: createChoreService({ chores, ids, clock }),
    streak: createStreakService({ streak }),
  };
  return {
    account: createAccountService({ auth, guard, clock }), nest, ...shared, home: createHomeService({ nest, ...shared, store: deviceVault, version: versions.current(), connection, clock }),
    reminders: createReminderService({ alerts, store: deviceVault, clock }), sounds: createSoundService({ speaker, store: deviceVault }), versions, connection, owner: readOwner(), practice,
  };
}
