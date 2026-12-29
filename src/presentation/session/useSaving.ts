import type { Result } from '../../domain/shared/result';
import { useSession } from './SessionProvider';

export function useSaving() {
  const { refresh } = useSession();
  // Lo guardado ya quedó a salvo: solo espera la actualización quien se queda en la misma pantalla mirando el cambio.
  return async (work: () => Promise<Result>, stays = false): Promise<Result> => {
    const saved = await work(), looked = refresh();
    if (stays) await looked;
    return saved;
  };
}
