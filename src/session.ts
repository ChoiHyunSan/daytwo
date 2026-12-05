import type { Session } from './model';

const key = 'dotoriday.session';

export async function savedSession(): Promise<Session | null> {
  const value = sessionStorage.getItem(key);
  return value ? JSON.parse(value) : null;
}

export async function saveSession(session: Session | null) {
  if (session) sessionStorage.setItem(key, JSON.stringify(session));
  else sessionStorage.removeItem(key);
}
