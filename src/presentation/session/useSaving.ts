import type { Result } from '../../domain/shared/result';
import { useSession } from './SessionProvider';

type Looks = { stays?: boolean; gone?: string[] };

export function useSaving() {
  const { refresh, hide } = useSession();
  // Lo guardado ya quedó a salvo: solo espera la actualización quien se queda en la misma pantalla mirando el cambio.
  return async (work: () => Promise<Result>, { stays, gone }: Looks = {}): Promise<Result> => {
    const saved = await work();
    if (saved.ok && gone) hide(gone);
    const looked = refresh();
    if (stays) await looked;
    return saved;
  };
}
