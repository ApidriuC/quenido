import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import type { KeyValueStore } from '../../application/ports';
import type { ServerConfig } from '../config/env';

export function createSupabase({ url, publishableKey }: ServerConfig, store: KeyValueStore) {
  const client = createClient(url, publishableKey, {
    auth: {
      storage: { getItem: store.read, setItem: store.write, removeItem: store.remove },
      autoRefreshToken: true, persistSession: true, detectSessionInUrl: false,
    },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => void (state === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh()));
  }
  return client;
}

export type Supabase = ReturnType<typeof createSupabase>;
