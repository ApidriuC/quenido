import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { myPending, passTurn, todayJobs, type Chore, type Job } from '../../domain/chores/chores';
import type { Result } from '../../domain/shared/result';
import { useSession } from './SessionProvider';
import { useOutbox } from './useOutbox';

type ChoreList = { chores: Chore[]; jobs: Job[]; turns: number; error: string; mark: (chore: Chore, done: boolean) => void; pass: (chore: Chore) => void; thank: (chore: Chore) => void; settled: () => Promise<unknown> };

const NOTHING: Record<string, Partial<Chore>> = {}, SKIP = () => undefined;
const Context = createContext<ChoreList>({ chores: [], jobs: [], turns: 0, error: '', mark: SKIP, pass: SKIP, thank: SKIP, settled: async () => undefined });

export const useChores = () => useContext(Context);

export function ChoresProvider({ children }: { children: ReactNode }) {
  const { services: { chores: service }, userId, home, date } = useSession(), { changes, setChanges, error, send, settled } = useOutbox(NOTHING), saved = home?.chores, nest = home?.nest;

  const value = useMemo<ChoreList>(() => {
    const chores = (saved ?? []).map((chore) => ({ ...chore, ...changes[chore.id] })), jobs = nest ? todayJobs(chores, date, nest) : [];
    const change = ({ id, name }: Chore, part: Partial<Chore>, work: () => Promise<Result>) => { setChanges((old) => ({ ...old, [id]: { ...old[id], ...part } })); send(name, work); };
    return {
      chores, jobs, turns: myPending(jobs).length, error, settled,
      mark: (chore, done) => change(chore, { doneOn: done ? date : null, doneBy: done ? userId : null, thanked: false }, () => service.mark(chore.id, done)),
      pass: (chore) => { if (nest) change(chore, passTurn(chore, date, nest), () => service.pass(chore, nest)); },
      thank: (chore) => change(chore, { thanked: true }, () => service.thank(chore.id)),
    };
  }, [saved, nest, changes, setChanges, error, send, settled, service, userId, date]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
