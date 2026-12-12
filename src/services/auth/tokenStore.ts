import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseAuthSession, type AuthSession, type TokenStore } from './types';

const SESSION_KEY = 'daytwo.auth.session.v1';

export const tokenStore: TokenStore = {
  async load(): Promise<AuthSession | null> {
    return parseAuthSession(await AsyncStorage.getItem(SESSION_KEY));
  },
  async save(session: AuthSession): Promise<void> {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  },
  async clear(): Promise<void> {
    await AsyncStorage.removeItem(SESSION_KEY);
  },
};
