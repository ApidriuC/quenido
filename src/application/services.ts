import type { Owner } from '../domain/account/privacy';
import type { Result } from '../domain/shared/result';
import type { AccountService } from './account/accountService';
import type { CalendarService } from './calendar/calendarService';
import type { ChoreService } from './chores/choreService';
import type { GoalService } from './goals/goalService';
import type { HomeService } from './home/homeService';
import type { MarketService } from './market/marketService';
import type { MoneyService } from './money/moneyService';
import type { NestService } from './nest/nestService';
import type { NoteService } from './notes/noteService';
import type { ConnectionGateway, VersionGateway } from './ports';
import type { ReminderService } from './reminders/reminderService';
import type { SoundService } from './sounds/soundService';
import type { StreakService } from './streak/streakService';

export type Practice = { code: string; invite: string; example: () => Promise<Result> };
export type Services = { account: AccountService; home: HomeService; nest: NestService; money: MoneyService; calendar: CalendarService; goals: GoalService; notes: NoteService; market: MarketService; chores: ChoreService; streak: StreakService; reminders: ReminderService; sounds: SoundService; versions: VersionGateway; connection: ConnectionGateway; owner: Owner; practice: Practice | null };
