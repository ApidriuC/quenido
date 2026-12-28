import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { AuthEvent } from '../../application/ports';
import type { Services } from '../../application/services';
import { needsConsent } from '../../domain/account/privacy';
import { today, type IsoDate } from '../../domain/calendar/dates';
import type { NestEvent } from '../../domain/calendar/events';
import type { Goal } from '../../domain/goals/goals';
import type { Ledger } from '../../domain/money/ledger';
import type { Invite, Nest } from '../../domain/nest/nest';
import type { Note } from '../../domain/notes/notes';
import { done, fail, ok, type Failure, type Result } from '../../domain/shared/result';

export type Flow =
  | { purpose: 'sign_up'; email: string; password: string; contact?: { fullName: string; phone: string; birthDate: string } }
  | { purpose: 'recovery' | 'renewed' | 'linked'; email: string };
export type Phase = 'starting' | 'guest' | 'recovering' | 'consenting' | 'hatching' | 'home' | 'broken';

type Home = { nest: Nest; ledger: Ledger; events: NestEvent[]; goals: Goal[]; notes: Note[] };
type Session = {
  services: Services; phase: Phase; email: string; userId: string; home: Home | null; date: IsoDate; failure: Failure | null;
  flow: Flow | null; setFlow: (flow: Flow | null) => void;
  invite: Invite | null; setInvite: (invite: Invite | null) => void;
  refresh: () => Promise<Result>;
};

const REFRESH_GAP = 15_000, LOOK_EVERY = 30_000;
const Context = createContext<Session | null>(null);

async function loadHome({ nest: nests, money, calendar, goals: eggs, notes: papers }: Services, userId: string): Promise<Result<Home>> {
  const [nest, ledger, events, goals, notes] = await Promise.all([nests.load(userId), money.load(), calendar.load(), eggs.load(), papers.load()]);
  if (!nest.ok) return nest;
  if (!ledger.ok) return ledger;
  if (!events.ok) return events;
  if (!goals.ok) return goals;
  return notes.ok ? ok({ nest: nest.value, ledger: ledger.value, events: events.value, goals: goals.value, notes: notes.value }) : notes;
}

export function useSession(): Session {
  const session = useContext(Context);
  if (!session) throw new Error('useSession necesita un SessionProvider');
  return session;
}

export function useHome(): Home {
  const { home } = useSession();
  if (!home) throw new Error('useHome solo sirve con la sesión abierta');
  return home;
}

export function useNest(): Nest {
  return useHome().nest;
}

export function SessionProvider({ services, children }: { services: Services; children: ReactNode }) {
  const [auth, setAuth] = useState<AuthEvent | null>(null);
  const [loaded, setLoaded] = useState<{ userId: string; result: Result<Home>; date: IsoDate; at: number } | null>(null);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [invite, setInvite] = useState<(Invite & { userId: string }) | null>(null);
  const pending = useRef<Flow | null>(null), lastLoad = useRef(0), asked = useRef(0), shown = useRef(0);
  const userId = auth?.user?.id ?? '', email = auth?.user?.email ?? '';

  useEffect(() => { pending.current = flow; }, [flow]);
  useEffect(() => services.account.watch((event) => {
    // Al salir no queda nada en memoria, ni siquiera lo que venía en camino.
    if (!event.user) { shown.current = ++asked.current; setLoaded(null); }
    setAuth((old) => (old && old.user?.id === event.user?.id && old.recovering === event.recovering ? old : event));
  }), [services]);

  const refresh = useCallback(async (): Promise<Result> => {
    if (!userId) return fail('session_expired');
    lastLoad.current = Date.now();
    const turn = ++asked.current, result = await loadHome(services, userId);
    if (!result.ok && result.code === 'session_expired') await services.account.signOut();
    // Una respuesta vieja que llega tarde no reemplaza a una más nueva.
    if (turn < shown.current) return result.ok ? done : result;
    if (result.ok) shown.current = turn;
    // Si solo falló la actualización, se conserva lo último que se vio.
    setLoaded((old) => (!result.ok && old?.userId === userId && old.result.ok ? old : { userId, result, date: today(), at: Date.now() }));
    return result.ok ? done : result;
  }, [services, userId]);

  useEffect(() => {
    if (!userId) return;
    const start = async () => {
      const waiting = pending.current;
      if (waiting?.purpose === 'sign_up' && waiting.contact && waiting.email === email && (await services.nest.acceptPrivacy(true)).ok) await services.nest.saveContact(userId, waiting.contact);
      await refresh();
    };
    void start();
    const watcher = AppState.addEventListener('change', (state) => { if (state === 'active' && Date.now() - lastLoad.current > REFRESH_GAP) void refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active' && !pending.current) void refresh(); }, LOOK_EVERY);
    return () => { watcher.remove(); clearInterval(timer); };
  }, [services, userId, email, refresh]);

  const session = useMemo<Session>(() => {
    const mine = loaded && loaded.userId === userId ? loaded.result : null, home = userId && mine?.ok ? mine.value : null;
    const failure = mine && !mine.ok ? mine : null;
    const phase: Phase = !auth ? 'starting' : !auth.user ? 'guest' : auth.recovering ? 'recovering' : failure ? 'broken' : !home ? 'starting' : needsConsent(home.nest.profile.privacy) ? 'consenting' : flow?.purpose === 'sign_up' || flow?.purpose === 'linked' ? 'hatching' : 'home';
    const live = invite && invite.userId === userId && Date.parse(invite.expiresAt) > (loaded?.at ?? 0) ? invite : null;
    return { services, phase, email, userId, home, date: loaded?.date ?? today(), failure, flow, setFlow, invite: live, setInvite: (next) => setInvite(next && { ...next, userId }), refresh };
  }, [services, auth, loaded, flow, invite, userId, email, refresh]);

  return <Context.Provider value={session}>{children}</Context.Provider>;
}
