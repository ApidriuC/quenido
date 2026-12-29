import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { unreadNotes } from '../../domain/notes/notes';
import { useSession } from './SessionProvider';

type Unread = { count: number; look: () => void };
const Context = createContext<Unread>({ count: 0, look: () => undefined });

export const useUnread = () => useContext(Context);

export function UnreadProvider({ children }: { children: ReactNode }) {
  const { services: { notes }, phase, userId, home, date } = useSession(), [seen, setSeen] = useState<{ userId: string; at: string } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void notes.seen(userId).then((at) => { if (live) setSeen({ userId, at }); });
    return () => { live = false; };
  }, [notes, userId]);
  useEffect(() => { if (phase === 'guest') void notes.forget(); }, [notes, phase]);

  const fresh = useMemo(() => (home && seen?.userId === userId ? unreadNotes(home.notes, userId, date, seen.at) : []), [home, seen, userId, date]);
  const look = useCallback(() => {
    if (!fresh[0]) return;
    setSeen({ userId, at: fresh[0].createdAt });
    void notes.look(userId, fresh[0]);
  }, [fresh, notes, userId]);
  const value = useMemo(() => ({ count: fresh.length, look }), [fresh, look]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
