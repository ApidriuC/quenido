import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import type { ConnectionGateway, KeyValueStore } from '../../application/ports';
import type { ServerConfig } from '../config/env';
import { createSavedSession } from './savedSession';

export function createSupabase({ url, publishableKey }: ServerConfig, store: KeyValueStore, connection: ConnectionGateway) {
  const saved = createSavedSession({ url, publishableKey }, store, connection);
  const client = createClient(url, publishableKey, {
    auth: {
      storage: { getItem: store.read, setItem: store.write, removeItem: store.remove }, storageKey: saved.key,
      autoRefreshToken: true, persistSession: true, detectSessionInUrl: false,
    },
    global: { fetch: saved.send },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => void (state === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh()));
  }
  return { client, saved };
}

export type Supabase = ReturnType<typeof createSupabase>['client'];
