import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { googleWebClientId } from '../../config/appVariant';

let configuredClientId = '';

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Google 로그인을 취소했어요.');
    this.name = 'GoogleSignInCancelledError';
  }
}

export async function signInWithGoogleIdToken(webClientId = googleWebClientId): Promise<{ idToken: string }> {
  if (!webClientId) {
    throw new Error('Google 로그인 설정(EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)이 비어 있어요.');
  }
  if (configuredClientId !== webClientId) {
    GoogleSignin.configure({ webClientId });
    configuredClientId = webClientId;
  }
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  try {
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') {
      throw new GoogleSignInCancelledError();
    }
    const idToken = response.data?.idToken;
    if (!idToken) {
      throw new Error('Google ID 토큰을 받지 못했어요.');
    }
    return { idToken };
  } catch (err) {
    if (err instanceof GoogleSignInCancelledError) throw err;
    if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) {
      throw new GoogleSignInCancelledError();
    }
    throw err;
  }
}

export async function signOutGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Ignore when user never signed in with Google on this device
  }
}
