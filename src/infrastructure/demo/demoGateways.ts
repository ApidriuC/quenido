import type { AuthEvent, AuthGateway, CalendarGateway, ChoreGateway, GoalGateway, MarketGateway, MoneyGateway, NestGateway, NoteGateway, StreakGateway } from '../../application/ports';
import type { Practice } from '../../application/services';
import { PRIVACY_VERSION } from '../../domain/account/privacy';
import { cleanInvite, type Nest } from '../../domain/nest/nest';
import { done, fail, ok, type ErrorCode, type Result } from '../../domain/shared/result';
import { NO_RUN } from '../../domain/streak/streak';
import { createDemoLife, emptyLife, exampleLife, type Life } from './demoLife';
import { createDemoMoney, emptyBook, exampleLedger, PARTNER, type Book } from './demoMoney';

const CODE = '482719', INVITE = 'NIDO-7K3F-9QWX';
type Account = { id: string; email: string; password: string; confirmed: boolean; nest: Nest; ledger: Book; life: Life };

const newAccount = (id: string, email: string, password: string, fullName: string): Account => ({
  id, email, password, confirmed: false, ledger: emptyBook(), life: emptyLife(),
  nest: {
    id: `nest-${id}`, me: { userId: id, seat: 1, income: 0, birthday: null, bird: { name: fullName.split(' ')[0]!, color: 'azul' } }, partner: null,
    plan: { homeAmount: 0, savingAmount: 0, splitMode: 'half', splitPercent: 50 }, profile: { fullName, phone: null, birthDate: null, paydays: [], privacy: null },
  },
});

type Gateways = { auth: AuthGateway; nests: NestGateway; money: MoneyGateway; calendar: CalendarGateway; goals: GoalGateway; notes: NoteGateway; market: MarketGateway; chores: ChoreGateway; streak: StreakGateway; practice: Practice };

export function createDemoGateways(): Gateways {
  const accounts = new Map<string, Account>(), listeners = new Set<(event: AuthEvent) => void>();
  let current: Account | null = null, recovering = false;
  const slow = <T>(value: Result<T>) => new Promise<Result<T>>((resolve) => setTimeout(() => resolve(value), 350));
  const refuse = (code: ErrorCode) => slow<never>(fail(code));
  const event = (): AuthEvent => ({ user: current && { id: current.id, email: current.email }, recovering });
  const enter = (account: Account | null, recovery = false) => { current = account; recovering = recovery; listeners.forEach((listen) => listen(event())); return slow(done); };
  const edit = (change: (nest: Nest) => Nest) => { if (!current) return refuse('session_expired'); current.nest = change(current.nest); return slow(done); };

  return {
    practice: {
      code: CODE, invite: INVITE,
      example() {
        const account = newAccount('demo-example', 'mateo@ejemplo.com', '', 'Mateo'), { nest } = account;
        account.confirmed = true;
        account.ledger = exampleLedger(account.id);
        account.life = exampleLife(account.id);
        account.nest = {
          ...nest, me: { ...nest.me, income: 3_600_000, birthday: '03-12' }, partner: { userId: PARTNER, seat: 2, income: 2_400_000, birthday: '05-21', bird: { name: 'Lucía', color: 'coral' } },
          plan: { ...nest.plan, homeAmount: 3_000_000, savingAmount: 1_500_000 }, profile: { ...nest.profile, phone: '3000000000', birthDate: '1997-03-12', paydays: [15, 31], privacy: PRIVACY_VERSION },
        };
        accounts.set(account.email, account);
        return enter(account);
      },
    },
    money: createDemoMoney(() => current, slow),
    ...createDemoLife(() => current, slow),
    auth: {
      signUp({ email, password, fullName }) {
        if (!accounts.has(email)) accounts.set(email, newAccount(`demo-${accounts.size + 1}`, email, password, fullName));
        return slow(done);
      },
      confirmSignUp(email, code) {
        const account = accounts.get(email);
        if (!account || account.confirmed || code !== CODE) return refuse('bad_code');
        account.confirmed = true;
        account.password = '';
        return enter(account);
      },
      resendSignUp: () => slow(done),
      signIn(email, password) {
        const account = accounts.get(email);
        if (!account || !password || account.password !== password) return refuse('bad_credentials');
        return account.confirmed ? enter(account) : refuse('email_unconfirmed');
      },
      requestReset: () => slow(done),
      confirmReset: (email, code) => { const account = accounts.get(email); return account && code === CODE ? enter(account, true) : refuse('bad_code'); },
      setFirstPassword: (password) => { if (current) current.password = password; return slow(done); },
      changePassword: (password) => { if (current) current.password = password; return slow(done); },
      signOut: () => enter(null),
      watch(listener) { listeners.add(listener); listener(event()); return () => listeners.delete(listener); },
    },
    nests: {
      load: () => current ? slow(ok(current.nest)) : refuse('session_expired'),
      saveBird: (_, bird) => edit((nest) => ({ ...nest, me: { ...nest.me, bird } })),
      saveIncome: (_, income) => edit((nest) => ({ ...nest, me: { ...nest.me, income } })),
      saveProfile: (_, profile) => edit((nest) => { const next = { ...nest.profile, ...profile }; return { ...nest, profile: next, me: { ...nest.me, birthday: next.birthDate?.slice(5) ?? null } }; }),
      acceptPrivacy: (version) => edit((nest) => ({ ...nest, profile: { ...nest.profile, privacy: version } })),
      savePlan: (_, plan) => edit((nest) => ({ ...nest, plan })),
      createInvite: () => slow(ok({ code: 'NIDO-2M8R-T4HC', expiresAt: new Date(Date.now() + 86_400_000).toISOString() })),
      join(code) {
        if (code !== cleanInvite(INVITE)) return refuse('invite_invalid');
        if (current) current.life = { ...current.life, streak: { ...current.life.streak, theirs: true } };
        return edit((nest) => ({ ...nest, partner: { userId: PARTNER, seat: 2, income: 0, birthday: '05-21', bird: { name: 'Lucía', color: 'coral' } } }));
      },
      leave() {
        if (current) current.life = { ...current.life, events: current.life.events.filter((event) => !event.anniversary), chores: current.life.chores.map((chore) => ({ ...chore, who: current!.id })), streak: { ...current.life.streak, run: NO_RUN, theirs: false, nudged: false } };
        return edit((nest) => ({ ...nest, partner: null }));
      },
      deleteAccount: () => { if (current) accounts.delete(current.email); return enter(null); },
    },
  };
}
