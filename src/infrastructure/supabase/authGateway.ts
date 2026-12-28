import type { AuthGateway } from '../../application/ports';
import { done, type Result } from '../../domain/shared/result';
import type { Prove } from '../human/humanCheck';
import type { Supabase } from './client';
import { toFailure } from './errors';

type Reply = { error: Parameters<typeof toFailure>[0] | null };

const settle = async (request: PromiseLike<Reply>): Promise<Result> => {
  try { const { error } = await request; return error ? toFailure(error) : done; } catch (error) { return toFailure(error as Error); }
};

export function createAuthGateway(supabase: Supabase, prove: Prove): AuthGateway {
  const { auth } = supabase;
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
    signOut: (scope) => settle(auth.signOut({ scope: scope === 'here' ? 'local' : 'global' })),
    watch(listener) {
      let recovering = false;
      const { data } = auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') recovering = true;
        if (!session) recovering = false;
        listener({ user: session ? { id: session.user.id, email: session.user.email ?? '' } : null, recovering });
      });
      return () => data.subscription.unsubscribe();
    },
  };
}
