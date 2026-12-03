import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';
import { config } from './config';

const SECURE_STORE_SIZE_LIMIT = 2048;

// SecureStore rejects values above ~2 KB on Android; large sessions are
// chunked across keys, with AsyncStorage as a last-resort fallback.
const chunkedSecureStore = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      const master = await SecureStore.getItemAsync(key);
      if (master == null) return null;
      const parsed = JSON.parse(master) as { chunks: string[] };
      return parsed.chunks.join('');
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += SECURE_STORE_SIZE_LIMIT) {
      chunks.push(value.slice(i, i + SECURE_STORE_SIZE_LIMIT));
    }
    await SecureStore.setItemAsync(key, JSON.stringify({ chunks }));
  },
  removeItem: async (key: string): Promise<void> => {
    await SecureStore.deleteItemAsync(key);
  },
};

const storageAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      return await chunkedSecureStore.getItem(key);
    } catch {
      return AsyncStorage.getItem(key);
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      await chunkedSecureStore.setItem(key, value);
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      await chunkedSecureStore.removeItem(key);
    } catch {
      await AsyncStorage.removeItem(key);
    }
  },
};

export const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
  auth: {
    storage: storageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
