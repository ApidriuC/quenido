import type { KeyValueStore } from '../../application/ports';

export function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    read: async (key) => data.get(key) ?? null,
    write: async (key, value) => void data.set(key, value),
    remove: async (key) => void data.delete(key),
  };
}
