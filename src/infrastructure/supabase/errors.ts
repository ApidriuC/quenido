import { fail, type ErrorCode, type Failure } from '../../domain/shared/result';

export type RemoteError = { code?: string | null; message?: string; status?: number; name?: string };

const KNOWN: Record<string, ErrorCode> = {
  invalid_credentials: 'bad_credentials', email_not_confirmed: 'email_unconfirmed',
  otp_expired: 'bad_code', otp_disabled: 'bad_code', validation_failed: 'bad_code',
  over_request_rate_limit: 'too_many_attempts', over_email_send_rate_limit: 'too_many_emails', captcha_failed: 'human_unproven',
  weak_password: 'password_simple', same_password: 'same_password', password_set: 'same_password', email_address_invalid: 'email_invalid',
  session_expired: 'session_expired', session_not_found: 'session_expired', refresh_token_not_found: 'session_expired', bad_jwt: 'session_expired',
  PGRST301: 'session_expired', PGRST303: 'session_expired', login_needed: 'session_expired',
  too_many_requests: 'too_many_attempts', too_many_rows: 'too_many_rows', not_yours: 'not_yours', bill_not_found: 'not_found', goal_full: 'over_goal', '23505': 'already_paid', already_bought: 'already_bought', nest_full: 'nest_full', login_again: 'login_again',
};

export const isRepeated = ({ code, message }: RemoteError) => code === '23505' && /_pkey"|"one_anniversary"/.test(message ?? '');

export function toFailure(error: RemoteError): Failure {
  const known = KNOWN[error.code ?? ''] ?? KNOWN[error.message ?? ''];
  if (known) return fail(known);
  if (error.status === 429) return fail('too_many_attempts');
  if (error.name === 'AuthRetryableFetchError' || /network request failed|failed to fetch|load failed|networkerror|(network|internet) connection|failed to send a request|timed? ?out/i.test(error.message ?? '')) return fail('offline');
  return fail('unexpected');
}
