import type { IsoDate } from '../../domain/calendar/dates';
import type { EventDraft, NestEvent } from '../../domain/calendar/events';
import type { Goal, GoalDraft } from '../../domain/goals/goals';
import type { BillDraft, Ledger, Movement, MovementDraft } from '../../domain/money/ledger';
import type { MonthPlan } from '../../domain/money/split';
import type { Bird, Invite, Nest, Profile } from '../../domain/nest/nest';
import type { Note, NoteDraft } from '../../domain/notes/notes';
import type { ReminderGroup } from '../../domain/reminders/reminders';
import type { Result } from '../../domain/shared/result';

export type User = { id: string; email: string };
export type AuthEvent = { user: User | null; recovering: boolean };

export interface AuthGateway {
  signUp(input: { email: string; password: string; fullName: string }): Promise<Result>;
  confirmSignUp(email: string, code: string): Promise<Result>;
  resendSignUp(email: string): Promise<Result>;
  signIn(email: string, password: string): Promise<Result>;
  requestReset(email: string): Promise<Result>;
  confirmReset(email: string, code: string): Promise<Result>;
  setFirstPassword(password: string): Promise<Result>;
  changePassword(password: string): Promise<Result>;
  signOut(scope: 'here' | 'everywhere'): Promise<Result>;
  watch(listener: (event: AuthEvent) => void): () => void;
}

export interface NestGateway {
  load(userId: string): Promise<Result<Nest>>;
  saveBird(userId: string, bird: Bird): Promise<Result>;
  saveIncome(userId: string, income: number): Promise<Result>;
  saveProfile(userId: string, profile: Partial<Omit<Profile, 'privacy'>>): Promise<Result>;
  acceptPrivacy(version: IsoDate): Promise<Result>;
  savePlan(nestId: string, plan: MonthPlan): Promise<Result>;
  createInvite(): Promise<Result<Invite>>;
  join(code: string): Promise<Result>;
  leave(): Promise<Result>;
  deleteAccount(): Promise<Result>;
}

export interface MoneyGateway {
  load(since: IsoDate, month: IsoDate): Promise<Result<Ledger>>;
  movementsBetween(from: IsoDate, to: IsoDate): Promise<Result<Movement[]>>;
  addMovement(id: string, draft: MovementDraft): Promise<Result>;
  editMovement(id: string, draft: MovementDraft): Promise<Result>;
  removeMovement(id: string): Promise<Result>;
  addBill(id: string, draft: BillDraft): Promise<Result>;
  editBill(id: string, draft: BillDraft): Promise<Result>;
  removeBill(id: string): Promise<Result>;
}

export interface CalendarGateway {
  load(): Promise<Result<NestEvent[]>>;
  add(id: string, draft: EventDraft): Promise<Result>;
  addAnniversary(id: string, draft: EventDraft): Promise<Result>;
  edit(id: string, draft: EventDraft): Promise<Result>;
  remove(id: string): Promise<Result>;
}

export interface GoalGateway {
  load(): Promise<Result<Goal[]>>;
  add(id: string, draft: GoalDraft): Promise<Result>;
  edit(id: string, changes: Partial<GoalDraft>): Promise<Result>;
  remove(id: string): Promise<Result>;
}

export interface NoteGateway {
  load(since: string): Promise<Result<Note[]>>;
  add(id: string, draft: NoteDraft): Promise<Result>;
  keep(id: string, kept: boolean): Promise<Result>;
}

export type AlertPermission = 'unasked' | 'granted' | 'denied' | 'missing';
export type Alert = { at: Date; title: string; body: string; group: ReminderGroup };

export interface AlertGateway {
  permission(): Promise<AlertPermission>;
  ask(): Promise<AlertPermission>;
  test(): Promise<Result>;
  replace(alerts: Alert[]): Promise<void>;
  wipe(): Promise<void>;
  watch(listener: (group: ReminderGroup) => void): () => void;
}

export interface KeyValueStore {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface VersionGateway {
  newer(): Promise<string | null>;
  open(version: string): void;
}

export interface Clock { now(): Date }
export interface IdMaker { next(): string }
