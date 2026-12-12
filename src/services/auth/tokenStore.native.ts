import * as SecureStore from 'expo-secure-store';
import { parseAuthSession, type AuthSession, type TokenStore } from './types';

const SESSION_KEY = 'daytwo.auth.session.v1';

export const tokenStore: TokenStore = {
  async load(): Promise<AuthSession | null> {
    return parseAuthSession(await SecureStore.getItemAsync(SESSION_KEY));
  },
  async save(session: AuthSession): Promise<void> {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  },
  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  },
};
