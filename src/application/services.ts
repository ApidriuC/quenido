import type { Owner } from '../domain/account/privacy';
import type { Result } from '../domain/shared/result';
import type { AccountService } from './account/accountService';
import type { CalendarService } from './calendar/calendarService';
import type { GoalService } from './goals/goalService';
import type { MoneyService } from './money/moneyService';
import type { NestService } from './nest/nestService';
import type { NoteService } from './notes/noteService';
import type { VersionGateway } from './ports';
import type { ReminderService } from './reminders/reminderService';

export type Practice = { code: string; invite: string; example: () => Promise<Result> };
export type Services = { account: AccountService; nest: NestService; money: MoneyService; calendar: CalendarService; goals: GoalService; notes: NoteService; reminders: ReminderService; versions: VersionGateway; owner: Owner; practice: Practice | null };
