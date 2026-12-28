import type { Result } from '../../domain/shared/result';
import { useSession } from './SessionProvider';

export function useSaving() {
  const { refresh } = useSession();
  // Lo guardado ya quedó a salvo: si solo falla la actualización, no se muestra como error.
  return async (work: () => Promise<Result>): Promise<Result> => { const saved = await work(); await refresh(); return saved; };
}
