export type AuthUser = {
  id: string;
  displayName: string;
  email: string | null;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};

export interface TokenStore {
  load(): Promise<AuthSession | null>;
  save(session: AuthSession): Promise<void>;
  clear(): Promise<void>;
}

export function parseAuthSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.accessToken === 'string' &&
      parsed.accessToken.length > 0 &&
      typeof parsed.refreshToken === 'string' &&
      parsed.refreshToken.length > 0 &&
      parsed.user &&
      typeof parsed.user.id === 'string'
    ) {
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
        user: {
          id: parsed.user.id,
          displayName: typeof parsed.user.displayName === 'string' ? parsed.user.displayName : '',
          email: typeof parsed.user.email === 'string' ? parsed.user.email : null,
        },
      };
    }
  } catch {
    // Corrupted storage falls back to signed-out state
  }
  return null;
}
