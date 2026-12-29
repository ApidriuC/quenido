import type { Result } from '../../domain/shared/result';
import { useSession } from './SessionProvider';

// Con señal y aun así sin respuesta, volver a abrir la app es lo único que suelta una conexión trabada.
export function useRetry() {
  const { refresh, services: { connection } } = useSession();
  return async (): Promise<Result> => {
    const tried = await refresh();
    if (!tried.ok && tried.code === 'offline' && connection.on()) connection.restart();
    return tried;
  };
}
