export type ErrorCode =
  | 'offline' | 'unexpected' | 'session_expired' | 'too_many_attempts' | 'too_many_emails'
  | 'bad_credentials' | 'email_unconfirmed' | 'bad_code' | 'same_password' | 'login_again' | 'human_unproven'
  | 'name_required' | 'name_invalid' | 'email_required' | 'email_invalid' | 'phone_invalid' | 'birth_required' | 'birth_invalid' | 'birth_minor' | 'privacy_required'
  | 'password_short' | 'password_simple' | 'password_personal' | 'password_required' | 'password_unsaved' | 'code_incomplete' | 'bird_required'
  | 'invite_invalid' | 'invite_locked' | 'invite_own' | 'invite_incomplete' | 'already_paired' | 'nest_full'
  | 'label_required' | 'label_invalid' | 'amount_required' | 'day_required' | 'date_future' | 'plan_invalid' | 'plan_too_high' | 'time_invalid' | 'saved_too_high' | 'over_goal' | 'note_required' | 'note_kept'
  | 'already_paid' | 'not_found' | 'not_yours' | 'too_many_rows' | 'alert_unsent' | 'alert_wait' | 'paydays_same'
  | 'thing_required' | 'thing_listed' | 'quantity_invalid' | 'already_bought'
  | 'chore_required' | 'days_required' | 'partner_silent';

export type FieldName =
  | 'fullName' | 'email' | 'phone' | 'birthDate' | 'password' | 'code' | 'birdName' | 'invite'
  | 'name' | 'amount' | 'movedOn' | 'dueDay' | 'homeAmount' | 'savingAmount'
  | 'secondPayday' | 'privacy' | 'startsOn' | 'startsAt' | 'target' | 'saved' | 'monthly' | 'body'
  | 'want' | 'quantity' | 'budget' | 'days';

export type Issues = Partial<Record<FieldName, ErrorCode | null>>;
export type Failure = { ok: false; code: ErrorCode; retryAt?: number; fields?: Issues };
export type Result<T = void> = { ok: true; value: T } | Failure;

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const done: Result = { ok: true, value: undefined };
export const fail = (code: ErrorCode, retryAt?: number): Failure => ({ ok: false, code, ...(retryAt ? { retryAt } : {}) });

export function verdict(issues: Issues): Result {
  const wrong = Object.entries(issues).filter(([, code]) => code) as [FieldName, ErrorCode][];
  return wrong[0] ? { ok: false, code: wrong[0][1], fields: Object.fromEntries(wrong) } : done;
}
