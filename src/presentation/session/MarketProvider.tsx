import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { staying } from '../../application/home/gone';
import { checkWant, readThing, type Thing } from '../../domain/market/market';
import { done, fail, verdict, type Result } from '../../domain/shared/result';
import { useSession } from './SessionProvider';
import { useOutbox } from './useOutbox';

type MarketList = { things: Thing[]; error: string; add: (text: string) => Promise<Result>; flip: (thing: Thing) => void; settled: () => Promise<unknown> };
type Changes = { added: Thing[]; marks: Record<string, boolean> };

const NOTHING: Changes = { added: [], marks: {} }, EMPTY: Thing[] = [];
const Context = createContext<MarketList>({ things: [], error: '', add: async () => fail('unexpected'), flip: () => undefined, settled: async () => undefined });

export const useMarket = () => useContext(Context);

export function MarketProvider({ children }: { children: ReactNode }) {
  const { services: { market }, userId, home, gone } = useSession(), { changes, setChanges, error, send, settled } = useOutbox(NOTHING), saved = home?.market.things ?? EMPTY;

  const value = useMemo<MarketList>(() => {
    const things = [...saved, ...staying(changes.added, gone).filter(({ id }) => !saved.some((thing) => thing.id === id))].map((thing) => ({ ...thing, got: changes.marks[thing.id] ?? thing.got }));
    return {
      things, error, settled,
      async add(text) {
        const valid = verdict(checkWant(text, things));
        if (!valid.ok) return valid;
        const thing: Thing = { ...readThing(text), id: market.newId(), addedBy: userId, got: false };
        setChanges((old) => ({ ...old, added: [...old.added, thing] }));
        send(thing.name, () => market.add(thing.id, text, things));
        return done;
      },
      flip({ id, name, got }) {
        setChanges((old) => ({ ...old, marks: { ...old.marks, [id]: !got } }));
        send(name, () => market.mark(id, !got));
      },
    };
  }, [saved, gone, changes, setChanges, error, send, settled, market, userId]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
