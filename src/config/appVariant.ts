export const isDemo = process.env.EXPO_PUBLIC_APP_VARIANT === 'demo';

export const apiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
export const devApiKey = (process.env.EXPO_PUBLIC_DEV_API_KEY ?? '').trim();
export const googleWebClientId = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim();

export const isRemoteEnabled = !isDemo && apiBaseUrl.length > 0;
