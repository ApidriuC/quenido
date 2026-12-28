import * as SecureStore from 'expo-secure-store';
import type { KeyValueStore } from '../../application/ports';

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY, keychainService: 'quenido' };

export const deviceVault: KeyValueStore = {
  read: (key) => SecureStore.getItemAsync(key, options),
  write: (key, value) => SecureStore.setItemAsync(key, value, options),
  remove: (key) => SecureStore.deleteItemAsync(key, options),
};
