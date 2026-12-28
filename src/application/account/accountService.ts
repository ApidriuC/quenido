import { today } from '../../domain/calendar/dates';
import { checkCode, checkEmail, checkNewPassword, checkRegistration, checkSignIn, cleanCode, cleanEmail, cleanRegistration, type Registration } from '../../domain/account/credentials';
import { done, fail, verdict, type ErrorCode, type Result } from '../../domain/shared/result';
import type { AuthEvent, AuthGateway, Clock } from '../ports';
import type { AttemptGuard, GuardedAction } from './attemptGuard';

const EMAIL_PAUSE = 60_000;
const COUNTED: ErrorCode[] = ['bad_credentials', 'bad_code', 'too_many_attempts'];

type Dependencies = { auth: AuthGateway; guard: AttemptGuard; clock: Clock };

export function createAccountService({ auth, guard, clock }: Dependencies) {
  let listener: (event: AuthEvent) => void = () => undefined, latest: AuthEvent | null = null, holding = false;

  // Retiene el aviso de sesión abierta hasta terminar: si algo falla, la persona sigue en la misma pantalla.
  const hold = async (work: () => Promise<Result>): Promise<Result> => {
    holding = true;
    try { return await work(); } finally { holding = false; if (latest) listener(latest); }
  };
  const attempt = async (action: GuardedAction, run: () => Promise<Result>): Promise<Result> => {
    const allowed = await guard.check(action);
    if (!allowed.ok) return allowed;
    const result = await run();
    if (result.ok) await guard.passed(action);
    else if (COUNTED.includes(result.code)) await guard.failed(action);
    return result;
  };
  const sendEmail = async (run: () => Promise<Result>): Promise<Result> => {
    const allowed = await guard.check('send_email');
    if (!allowed.ok) return fail('too_many_emails', allowed.retryAt);
    const result = await run();
    if (result.ok) await guard.pause('send_email', EMAIL_PAUSE);
    return result;
  };

  return {
    async register(form: Registration): Promise<Result<Registration>> {
      const clean = cleanRegistration(form), valid = verdict(checkRegistration(clean, today(clock.now())));
      if (!valid.ok) return valid;
      const sent = await auth.signUp({ email: clean.email, password: clean.password, fullName: clean.fullName });
      return sent.ok ? { ok: true, value: clean } : sent;
    },
    async confirmEmail(email: string, code: string, password: string): Promise<Result> {
      const clean = cleanCode(code), valid = verdict(checkCode(clean));
      if (!valid.ok) return valid;
      return hold(async () => {
        const confirmed = await attempt('verify_code', () => auth.confirmSignUp(cleanEmail(email), clean));
        if (!confirmed.ok) return confirmed;
        // El servidor descarta la contraseña previa al confirmar, porque pudo ponerla alguien ajeno al correo.
        const first = await auth.setFirstPassword(password), saved = first.ok ? first : await auth.setFirstPassword(password);
        if (saved.ok || saved.code === 'same_password') return done;
        await auth.signOut('here');
        return fail('password_unsaved');
      });
    },
    resendConfirmation: (email: string) => sendEmail(() => auth.resendSignUp(cleanEmail(email))),
    async signIn(email: string, password: string): Promise<Result> {
      const valid = verdict(checkSignIn(email, password));
      return valid.ok ? attempt('sign_in', () => auth.signIn(cleanEmail(email), password)) : valid;
    },
    async requestReset(email: string): Promise<Result> {
      const clean = cleanEmail(email), valid = verdict(checkEmail(clean));
      return valid.ok ? sendEmail(() => auth.requestReset(clean)) : valid;
    },
    async confirmReset(email: string, code: string): Promise<Result> {
      const clean = cleanCode(code), valid = verdict(checkCode(clean));
      return valid.ok ? attempt('verify_code', () => auth.confirmReset(cleanEmail(email), clean)) : valid;
    },
    async setNewPassword(email: string, password: string): Promise<Result> {
      const valid = verdict(checkNewPassword(email, password));
      if (!valid.ok) return valid;
      const changed = await auth.changePassword(password);
      if (!changed.ok) return changed;
      await guard.passed('sign_in');
      const closed = await auth.signOut('everywhere');
      if (!closed.ok) await auth.signOut('here');
      return done;
    },
    signOut: () => auth.signOut('here'),
    watch(next: (event: AuthEvent) => void) {
      listener = next;
      return auth.watch((event) => { latest = event; if (!holding) next(event); });
    },
  };
}

export type AccountService = ReturnType<typeof createAccountService>;
