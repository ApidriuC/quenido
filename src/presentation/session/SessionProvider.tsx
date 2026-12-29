import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { withoutGone, type Gone } from '../../application/home/gone';
import type { Home } from '../../application/home/homeService';
import type { AuthEvent } from '../../application/ports';
import type { Services } from '../../application/services';
import { needsConsent } from '../../domain/account/privacy';
import { today, type IsoDate } from '../../domain/calendar/dates';
import type { Invite, Nest } from '../../domain/nest/nest';
import { done, fail, ok, type Failure, type Result } from '../../domain/shared/result';

export type Flow =
  | { purpose: 'sign_up'; email: string; password: string; contact?: { fullName: string; phone: string; birthDate: string } }
  | { purpose: 'recovery' | 'renewed' | 'linked'; email: string };
export type Phase = 'starting' | 'guest' | 'recovering' | 'consenting' | 'hatching' | 'home' | 'broken';

// De dónde viene lo que se ve: del servidor, de la copia del celular, o de la copia porque el servidor no respondió.
type Origin = 'server' | 'copy' | 'stranded';
type Session = {
  services: Services; phase: Phase; email: string; userId: string; home: Home | null; origin: Origin; seenAt: number; online: boolean; date: IsoDate; failure: Failure | null;
  flow: Flow | null; setFlow: (flow: Flow | null) => void;
  invite: Invite | null; setInvite: (invite: Invite | null) => void;
  refresh: () => Promise<Result>;
  gone: Gone; hide: (ids: string[]) => void;
};

type Loaded = { userId: string; result: Result<Home>; date: IsoDate; at: number; origin: Origin };

const REFRESH_GAP = 15_000, LOOK_EVERY = 30_000, PATIENCE = 8_000, NONE: Gone = new Set();
const Context = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(Context);
  if (!session) throw new Error('useSession necesita un SessionProvider');
  return session;
}

// Al cerrar la sesión, la pantalla que va saliendo conserva lo último que mostraba hasta que se quita.
export function useHome(): Home {
  const { home } = useSession(), [kept, setKept] = useState(home), shown = home ?? kept;
  if (home && home !== kept) setKept(home);
  if (!shown) throw new Error('useHome solo sirve con la sesión abierta');
  return shown;
}

export function useNest(): Nest {
  return useHome().nest;
}

export function SessionProvider({ services, children }: { services: Services; children: ReactNode }) {
  const [auth, setAuth] = useState<AuthEvent | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null), [online, setOnline] = useState(() => services.connection.on());
  const [flow, setFlow] = useState<Flow | null>(null);
  // Lo que ya se borró en el servidor sale de la pantalla de una, aunque la actualización se demore o falle.
  const [gone, setGone] = useState(NONE), hide = useCallback((ids: string[]) => setGone((old) => new Set([...old, ...ids])), [setGone]);
  const [invite, setInvite] = useState<(Invite & { userId: string }) | null>(null);
  const pending = useRef<Flow | null>(null), lastLoad = useRef(0), asked = useRef(0), shown = useRef(0);
  const userId = auth?.user?.id ?? '', email = auth?.user?.email ?? '';

  useEffect(() => { pending.current = flow; }, [flow]);
  useEffect(() => services.account.watch((event) => {
    // Al salir no queda nada en memoria, ni siquiera lo que venía en camino.
    if (!event.user) { shown.current = ++asked.current; setLoaded(null); setGone(NONE); void services.home.forget(); }
    setAuth((old) => (old && old.user?.id === event.user?.id && old.recovering === event.recovering ? old : event));
  }), [services]);

  const refresh = useCallback(async (): Promise<Result> => {
    if (!userId) return fail('session_expired');
    lastLoad.current = Date.now();
    const turn = ++asked.current;
    // Si solo falló la actualización, se conserva lo último que se vio.
    const miss = (failure: Failure) => setLoaded((old) => {
      if (old?.userId !== userId || !old.result.ok) return { userId, result: failure, date: today(), at: Date.now(), origin: 'server' };
      return old.origin === 'copy' ? { ...old, origin: 'stranded' } : old;
    });
    // Un wifi sin internet puede demorar mucho en fallar: se avisa antes, y si la respuesta llega igual se muestra.
    const late = setTimeout(() => { if (turn > shown.current) miss(fail('offline')); }, PATIENCE), result = await services.home.load(userId);
    clearTimeout(late);
    if (!result.ok && result.code === 'session_expired') await services.account.signOut();
    // Una respuesta vieja que llega tarde no reemplaza a una más nueva.
    if (turn < shown.current) return result.ok ? done : result;
    if (result.ok) { shown.current = turn; void services.home.keep(userId, result.value); }
    if (!result.ok) { miss(result); return result; }
    setLoaded({ userId, result, date: today(), at: Date.now(), origin: 'server' });
    return done;
  }, [services, userId]);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    const start = async () => {
      // La copia va primero: sin internet la consulta falla de una y le ganaría.
      const copy = await services.home.last(userId);
      if (!live) return;
      if (copy) setLoaded((old) => (old?.userId === userId ? old : { userId, result: ok(copy.home), date: today(), at: copy.at, origin: 'copy' }));
      const waiting = pending.current;
      if (waiting?.purpose === 'sign_up' && waiting.contact && waiting.email === email && (await services.nest.acceptPrivacy(true)).ok) await services.nest.saveContact(userId, waiting.contact);
      await refresh();
    };
    void start();
    const watcher = AppState.addEventListener('change', (state) => { if (state === 'active' && Date.now() - lastLoad.current > REFRESH_GAP) void refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active' && !pending.current) void refresh(); }, LOOK_EVERY);
    return () => { live = false; watcher.remove(); clearInterval(timer); };
  }, [services, userId, email, refresh]);

  useEffect(() => services.connection.watch((on) => { setOnline(on); if (on) void refresh(); }), [services, refresh]);

  const session = useMemo<Session>(() => {
    const mine = loaded && loaded.userId === userId ? loaded.result : null, home = userId && mine?.ok ? withoutGone(mine.value, gone) : null;
    const failure = mine && !mine.ok ? mine : null;
    const phase: Phase = !auth ? 'starting' : !auth.user ? 'guest' : auth.recovering ? 'recovering' : failure ? 'broken' : !home ? 'starting' : needsConsent(home.nest.profile.privacy) ? 'consenting' : flow?.purpose === 'sign_up' || flow?.purpose === 'linked' ? 'hatching' : 'home';
    const live = invite && invite.userId === userId && Date.parse(invite.expiresAt) > (loaded?.at ?? 0) ? invite : null;
    return { services, phase, email, userId, home, origin: loaded?.origin ?? 'server', seenAt: loaded?.at ?? 0, online, date: loaded?.date ?? today(), failure, flow, setFlow, invite: live, setInvite: (next) => setInvite(next && { ...next, userId }), refresh, gone, hide };
  }, [services, auth, loaded, flow, invite, userId, email, refresh, online, gone, hide]);

  return <Context.Provider value={session}>{children}</Context.Provider>;
}
