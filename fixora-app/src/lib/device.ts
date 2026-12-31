import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Small things kept on the device between launches.
 * Native: encrypted (iOS Keychain / Android Keystore).
 * Web preview: localStorage, because SecureStore has no web implementation.
 */
export const device = {
  get: async (key: string) => (Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItemAsync(key)),
  set: async (key: string, value: string) => (Platform.OS === 'web' ? localStorage.setItem(key, value) : SecureStore.setItemAsync(key, value)),
  remove: async (key: string) => (Platform.OS === 'web' ? localStorage.removeItem(key) : SecureStore.deleteItemAsync(key)),
};
