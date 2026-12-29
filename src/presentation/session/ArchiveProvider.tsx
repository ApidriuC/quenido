import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { staying } from '../../application/home/gone';
import type { Movement } from '../../domain/money/ledger';
import { useSession } from './SessionProvider';

type Months = Record<string, Movement[]>;
type Archive = { months: Months; keep: (month: string, movements: Movement[]) => void };
const Context = createContext<Archive>({ months: {}, keep: () => undefined });

// Guarda los meses viejos ya consultados, y los suelta si cambia la persona o el nido.
export function ArchiveProvider({ children }: { children: ReactNode }) {
  const { userId, home, gone } = useSession(), owner = `${userId}|${home?.nest.id ?? ''}`, [kept, setKept] = useState<{ owner: string; months: Months }>({ owner: '', months: {} });
  const keep = useCallback((month: string, movements: Movement[]) => setKept((old) => ({ owner, months: { ...(old.owner === owner ? old.months : {}), [month]: movements } })), [owner]);
  const value = useMemo(() => ({ months: kept.owner === owner ? Object.fromEntries(Object.entries(kept.months).map(([month, movements]) => [month, staying(movements, gone)])) : {}, keep }), [kept, owner, keep, gone]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useArchive = () => useContext(Context);

export function useMovement(id: string | undefined): Movement | null {
  const { home } = useSession(), { months } = useArchive();
  return [home?.ledger.movements ?? [], ...Object.values(months)].flat().find((m) => m.id === id) ?? null;
}
