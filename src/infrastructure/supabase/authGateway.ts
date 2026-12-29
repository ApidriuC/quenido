import type { AuthGateway, ConnectionGateway } from '../../application/ports';
import { done, type Result } from '../../domain/shared/result';
import type { Prove } from '../human/humanCheck';
import type { Supabase } from './client';
import { toFailure } from './errors';
import type { SavedSession } from './savedSession';

const PATIENCE = 1500, GOODBYE = 4000;

type Reply = { error: Parameters<typeof toFailure>[0] | null };

const settle = async (request: PromiseLike<Reply>): Promise<Result> => {
  try { const { error } = await request; return error ? toFailure(error) : done; } catch (error) { return toFailure(error as Error); }
};

export function createAuthGateway(supabase: Supabase, saved: SavedSession, connection: ConnectionGateway, prove: Prove): AuthGateway {
  const { auth } = supabase;
  let left: () => void = () => undefined;
  const proven = (action: string, send: (captchaToken?: string) => PromiseLike<Reply>) => settle(prove(action).then(send));
  return {
    signUp: ({ email, password, fullName }) => proven('sign_up', (captchaToken) => auth.signUp({ email, password, options: { data: { full_name: fullName }, captchaToken } })),
    confirmSignUp: (email, token) => settle(auth.verifyOtp({ email, token, type: 'email' })),
    resendSignUp: (email) => proven('resend', (captchaToken) => auth.resend({ type: 'signup', email, options: { captchaToken } })),
    signIn: (email, password) => proven('sign_in', (captchaToken) => auth.signInWithPassword({ email, password, options: { captchaToken } })),
    requestReset: (email) => proven('reset', (captchaToken) => auth.resetPasswordForEmail(email, { captchaToken })),
    confirmReset: (email, token) => settle(auth.verifyOtp({ email, token, type: 'recovery' })),
    setFirstPassword: (password) => settle(supabase.rpc('set_first_password', { p_password: password })),
    changePassword: (password) => settle(auth.updateUser({ password })),
    async signOut(scope) {
      if (scope === 'everywhere') return settle(auth.signOut({ scope: 'global' }));
      // Salir de este celular no depende del internet: si el servidor no contesta, la sesión se borra de aquí igual.
      const told = connection.on() && (await Promise.race([settle(auth.signOut({ scope: 'local' })), connection.back(GOODBYE)]));
      if (!told || !told.ok) { await saved.forget(); left(); }
      return done;
    },
    watch(listener) {
      let recovering = false;
      left = () => listener({ user: null, recovering: false });
      // Sin internet la librería no sabe si hay sesión y contesta que no: manda la que está guardada en el celular.
      const fromPhone = async (or: () => void) => { const user = await saved.user(); if (user) listener({ user, recovering }); else or(); };
      const early = setTimeout(() => void fromPhone(() => undefined), connection.on() ? PATIENCE : 0);
      const { data } = auth.onAuthStateChange((event, session) => {
        clearTimeout(early);
        if (event === 'PASSWORD_RECOVERY') recovering = true;
        if (!session) recovering = false;
        const tell = () => listener({ user: session ? { id: session.user.id, email: session.user.email ?? '' } : null, recovering });
        if (event === 'INITIAL_SESSION' && !session) void fromPhone(tell); else tell();
      });
      return () => { clearTimeout(early); data.subscription.unsubscribe(); };
    },
  };
}
