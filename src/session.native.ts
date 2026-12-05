import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';
import type { Session } from './model';

const key = 'dotoriday.session';

export async function savedSession(): Promise<Session | null> {
  const value = await getItemAsync(key);
  return value ? JSON.parse(value) : null;
}

export async function saveSession(session: Session | null) {
  if (session) await setItemAsync(key, JSON.stringify(session));
  else await deleteItemAsync(key);
}
