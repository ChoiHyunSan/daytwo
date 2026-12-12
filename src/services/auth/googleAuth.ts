import { googleWebClientId } from '../../config/appVariant';

type GisCredentialResponse = { credential?: string };
type GisPromptMoment = {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
};
type GisGoogle = {
  accounts?: {
    id?: {
      initialize: (opts: {
        client_id: string;
        callback: (res: GisCredentialResponse) => void;
        ux_mode?: 'popup';
      }) => void;
      prompt: (listener?: (moment: GisPromptMoment) => void) => void;
    };
  };
};

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Google 로그인을 취소했어요.');
    this.name = 'GoogleSignInCancelledError';
  }
}

let gisLoadPromise: Promise<GisGoogle> | null = null;

function loadGis(): Promise<GisGoogle> {
  const win = globalThis as unknown as { google?: GisGoogle; document?: Document };
  if (win.google?.accounts?.id) return Promise.resolve(win.google);
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise<GisGoogle>((resolve, reject) => {
    if (!win.document) {
      reject(new Error('웹 브라우저 환경에서만 Google 웹 로그인을 사용할 수 있어요.'));
      return;
    }
    const script = win.document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      if (win.google?.accounts?.id) resolve(win.google);
      else reject(new Error('Google 로그인 스크립트를 불러오지 못했어요.'));
    };
    script.onerror = () => reject(new Error('Google 로그인 스크립트를 불러오지 못했어요.'));
    win.document.head.appendChild(script);
  }).catch((err) => {
    gisLoadPromise = null;
    throw err;
  });
  return gisLoadPromise;
}

export async function signInWithGoogleIdToken(webClientId = googleWebClientId): Promise<{ idToken: string }> {
  if (!webClientId) {
    throw new Error('Google 로그인 설정(EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)이 비어 있어요.');
  }
  const google = await loadGis();
  return new Promise<{ idToken: string }>((resolve, reject) => {
    let settled = false;
    google.accounts!.id!.initialize({
      client_id: webClientId,
      ux_mode: 'popup',
      callback: (res) => {
        if (settled) return;
        settled = true;
        if (res.credential) resolve({ idToken: res.credential });
        else reject(new Error('Google ID 토큰을 받지 못했어요.'));
      },
    });
    google.accounts!.id!.prompt((moment) => {
      if (settled) return;
      if (moment.isDismissedMoment?.() || moment.isSkippedMoment?.()) {
        settled = true;
        reject(new GoogleSignInCancelledError());
      } else if (moment.isNotDisplayed?.()) {
        settled = true;
        reject(new Error('브라우저에서 Google 로그인 창을 열 수 없어요. 팝업 차단을 확인해 주세요.'));
      }
    });
  });
}

export async function signOutGoogle(): Promise<void> {
  // No persistent Google session to revoke on web GIS One Tap
}
