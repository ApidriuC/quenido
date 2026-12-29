import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import type { AlertPermission } from '../../application/ports';
import type { ReminderSettings, WrittenReminder } from '../../application/reminders/reminderService';
import type { ReminderGroup } from '../../domain/reminders/reminders';
import type { Result } from '../../domain/shared/result';
import { reminderText } from '../copy/reminders';
import { useSession } from './SessionProvider';

type Known = { userId: string; permission: AlertPermission; settings: ReminderSettings };
type Reminders = { known: Known | null; next: WrittenReminder | null; change: (changes: Partial<ReminderSettings>) => void; enable: () => Promise<Result | null>; test: () => Promise<Result> };

const TABS = { bills: '/money', dates: '/dates', goals: '/goals', notes: '/notes', chores: '/chores', streak: '/nest' } as const;
const WEB = Platform.OS === 'web', Context = createContext<Reminders | null>(null);

export function useReminders(): Reminders {
  const reminders = useContext(Context);
  if (!reminders) throw new Error('useReminders necesita un ReminderProvider');
  return reminders;
}

export function ReminderProvider({ children }: { children: ReactNode }) {
  const { services: { reminders }, phase, userId, home, origin, refresh } = useSession(), router = useRouter();
  const [found, setFound] = useState<Known | null>(null), [tapped, setTapped] = useState<{ group: ReminderGroup } | null>(null), visited = useRef(tapped);
  const known = userId && found?.userId === userId ? found : null;

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void Promise.all([reminders.permission(), reminders.settings(userId)]).then(([permission, settings]) => { if (live) setFound({ userId, permission, settings }); });
    // El permiso también se puede cambiar por fuera, en los ajustes del iPhone.
    const watcher = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reminders.permission().then((permission) => { if (live) setFound((old) => (old && old.permission !== permission ? { ...old, permission } : old)); });
    });
    return () => { live = false; watcher.remove(); };
  }, [reminders, userId]);

  const list = useMemo(() => (home && origin === 'server' && known?.permission === 'granted' ? reminders.plan(home, known.settings).map((reminder): WrittenReminder => ({ ...reminder, ...reminderText(reminder) })) : null), [reminders, home, origin, known]);
  useEffect(() => { if (list && known) void reminders.sync(list, known.settings); }, [reminders, list, known]);
  useEffect(() => { if (phase === 'guest') void reminders.clear(); }, [reminders, phase]);

  useEffect(() => reminders.watch((group) => setTapped({ group })), [reminders]);
  useEffect(() => {
    if (!tapped || phase !== 'home' || visited.current === tapped) return;
    visited.current = tapped;
    if (['notes', 'chores', 'streak'].includes(tapped.group)) void refresh();
    router.dismissTo(TABS[tapped.group]);
  }, [tapped, phase, router, refresh]);

  const change = useCallback((changes: Partial<ReminderSettings>) => {
    if (!known) return;
    const settings = { ...known.settings, ...changes };
    setFound({ ...known, settings });
    void reminders.saveSettings(known.userId, settings);
  }, [reminders, known]);
  const enable = useCallback(async () => {
    const permission = await reminders.ask(), tried = permission === 'granted' ? await reminders.test() : null;
    if (!tried || tried.ok) setFound((old) => old && { ...old, permission });
    return tried;
  }, [reminders]);

  const value = useMemo(() => ({ known, next: list?.find(({ group }) => WEB || group !== 'chores') ?? null, change, enable, test: reminders.test }), [known, list, change, enable, reminders]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
