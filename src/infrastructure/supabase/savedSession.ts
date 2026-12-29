import type { ConnectionGateway, KeyValueStore, User } from '../../application/ports';
import type { ServerConfig } from '../config/env';

const LOOK = 2000, RETRY = 1500, TRIES = 5;

export function createSavedSession({ url, publishableKey }: ServerConfig, store: KeyValueStore, connection: ConnectionGateway) {
  // Es el mismo nombre que usa la librería: si cambia, todos tendrían que volver a entrar.
  const key = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;

  const user = async (): Promise<User | null> => {
    try {
      const { id, email } = (JSON.parse((await store.read(key)) ?? 'null') as { user?: { id?: unknown; email?: unknown } } | null)?.user ?? {};
      return typeof id === 'string' ? { id, email: typeof email === 'string' ? email : '' } : null;
    } catch { return null; }
  };

  // Un fallo al renovar la sesión se queda un minuto en la librería, y mientras tanto todo sale como si nadie hubiera entrado.
  // Por eso la renovación espera a que vuelva el internet, y sin sesión confirmada no sale ninguna consulta.
  const send = async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const address = input instanceof Request ? input.url : String(input);
    if (address.includes('grant_type=refresh_token')) {
      for (let tries = 1; ; tries++) {
        while (!connection.on() && (await user())) await connection.back(LOOK);
        try { return await fetch(input, init); } catch (error) { if (tries >= TRIES || !(await user())) throw error; }
        await connection.back(RETRY);
      }
    }
    const bearer = new Headers(init?.headers).get('Authorization');
    if (/\/(rest|functions)\/v1\//.test(address) && (!bearer || bearer === `Bearer ${publishableKey}`) && (await user())) throw new TypeError('Failed to fetch');
    return fetch(input, init);
  };

  return { key, user, send, forget: () => store.remove(key) };
}

export type SavedSession = ReturnType<typeof createSavedSession>;
