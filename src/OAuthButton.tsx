import { exchangeCodeAsync, makeRedirectUri, ResponseType, useAuthRequest, useAutoDiscovery } from 'expo-auth-session';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { LogIn } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { oauthChallenge, oauthLogin } from './api';
import type { Session } from './model';
import { Button, Notice } from './ui';

maybeCompleteAuthSession();

const issuer = process.env.EXPO_PUBLIC_OIDC_ISSUER;
const clientId = Platform.select({
  android: process.env.EXPO_PUBLIC_OIDC_ANDROID_CLIENT_ID,
  ios: process.env.EXPO_PUBLIC_OIDC_IOS_CLIENT_ID,
  default: process.env.EXPO_PUBLIC_OIDC_WEB_CLIENT_ID,
});
export const passwordAuthEnabled = process.env.EXPO_PUBLIC_PASSWORD_AUTH !== 'disabled';

export function OAuthButton({ onSession }: { onSession: (session: Session) => Promise<void> }) {
  return issuer && clientId ? <OAuthFlow issuer={issuer} clientId={clientId} onSession={onSession} /> : null;
}

function OAuthFlow({ issuer, clientId, onSession }: {
  issuer: string; clientId: string; onSession: (session: Session) => Promise<void>;
}) {
  const discovery = useAutoDiscovery(issuer);
  const [nonce, setNonce] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const redirectUri = makeRedirectUri({ scheme: 'dotoriday', path: 'oauth' });
  const [request, , prompt] = useAuthRequest({
    clientId, redirectUri, responseType: ResponseType.Code, scopes: ['openid', 'profile', 'email'],
    usePKCE: true, extraParams: { nonce },
  }, discovery);

  async function prepare() {
    setLoading(true);
    setError('');
    try {
      const challenge = await oauthChallenge();
      setNonce(challenge.nonce);
    } catch (error) {
      setNonce('');
      setError(error instanceof Error ? error.message : '로그인을 시작할 수 없어요.');
    } finally { setLoading(false); }
  }

  useEffect(() => { void prepare(); }, []);

  async function authenticate() {
    if (!request?.codeVerifier || !discovery || !nonce) return;
    setLoading(true);
    setError('');
    try {
      const result = await prompt();
      if (result.type === 'cancel' || result.type === 'dismiss') return;
      if (result.type !== 'success' || !result.params.code) throw new Error('OAuth 로그인이 완료되지 않았어요.');
      const tokens = await exchangeCodeAsync({
        clientId, redirectUri, code: result.params.code, extraParams: { code_verifier: request.codeVerifier },
      }, discovery);
      if (!tokens.idToken) throw new Error('로그인 제공자가 ID 토큰을 반환하지 않았어요.');
      await onSession(await oauthLogin(tokens.idToken, nonce));
    } catch (error) {
      setError(error instanceof Error ? error.message : '로그인에 실패했어요.');
      setNonce('');
    } finally { setLoading(false); }
  }

  return (
    <View style={{ gap: 8 }}>
      <Button title={loading ? '로그인 준비 중…' : nonce || !error ? 'OAuth로 로그인' : 'OAuth 다시 연결'}
        icon={LogIn} onPress={() => void (nonce ? authenticate() : prepare())}
        disabled={loading || (Boolean(nonce) && !request)} />
      {error && <Notice text={error} error />}
    </View>
  );
}
