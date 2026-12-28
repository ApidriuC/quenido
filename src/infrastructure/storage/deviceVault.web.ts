import type { KeyValueStore } from '../../application/ports';

export const deviceVault: KeyValueStore = {
  read: async (key) => localStorage.getItem(key),
  write: async (key, value) => localStorage.setItem(key, value),
  remove: async (key) => localStorage.removeItem(key),
};
