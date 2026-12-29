import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { decorOf, freshPrizes, NO_RUN, shownDecor, viewStreak, type Decor, type DecorId, type Prize, type Streak, type StreakView } from '../../domain/streak/streak';
import { DECOR_WORDS } from '../copy/streak';
import { useSession } from './SessionProvider';
import { useOutbox } from './useOutbox';

type NestLife = { streak: Streak; view: StreakView; decor: Decor[]; shown: DecorId[]; fresh: Prize[]; error: string; show: (id: DecorId, shown: boolean) => void; celebrate: () => void };

const NOTHING: Partial<Record<DecorId, boolean>> = {}, NONE: Streak = { ...NO_RUN, on: '2000-01-01', theirs: false, nudged: false, bills: 0, eggs: 0, prizes: [] }, SKIP = () => undefined;
const EMPTY: NestLife = { streak: NONE, view: viewStreak(NONE), decor: decorOf(NONE), shown: [], fresh: [], error: '', show: SKIP, celebrate: SKIP };
const Context = createContext(EMPTY);

export const useStreak = () => useContext(Context);

export function StreakProvider({ children }: { children: ReactNode }) {
  const { services: { streak: service }, userId, home } = useSession(), { changes, setChanges, error, send } = useOutbox(NOTHING), [cheered, setCheered] = useState({ userId: '', until: '' }), saved = home?.streak;

  const streak = useMemo<Streak>(() => {
    if (!saved) return NONE;
    const until = cheered.userId === userId ? cheered.until : '';
    return { ...saved, prizes: saved.prizes.map((prize) => ({ ...prize, shown: changes[prize.id] ?? prize.shown, fresh: prize.fresh && Date.parse(prize.at) > (Date.parse(until) || 0) })) };
  }, [saved, changes, cheered, userId]);
  const show = useCallback((id: DecorId, on: boolean) => { setChanges((old) => ({ ...old, [id]: on })); send(DECOR_WORDS[id].name, () => service.show(id, on)); }, [setChanges, send, service]);
  const celebrate = useCallback(() => {
    const until = freshPrizes(streak).at(-1)?.at;
    if (!until) return;
    setCheered({ userId, until });
    void service.celebrate(until);
  }, [streak, userId, service]);

  const value = useMemo<NestLife>(() => ({ streak, view: viewStreak(streak), decor: decorOf(streak), shown: shownDecor(streak), fresh: freshPrizes(streak), error, show, celebrate }), [streak, error, show, celebrate]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
