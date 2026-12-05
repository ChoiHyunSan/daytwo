import { Platform } from 'react-native';
import type { Change, Comment, Person, Session, Snapshot } from './model';

const loopback = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
export const apiBase = (process.env.EXPO_PUBLIC_API_URL || `http://${loopback}:4781`).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let response: Response;
  try {
    response = await fetch(apiBase + path, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없어요. 연결을 확인하고 다시 시도해 주세요.');
  } finally {
    clearTimeout(timeout);
  }
  if (response.status === 204) return undefined as T;
  const content = await response.json().catch(() => null);
  if (!response.ok || content === null) {
    throw new ApiError(response.status, content?.error?.code ?? 'SERVER_ERROR',
      content?.error?.message ?? '서버 응답을 확인할 수 없어요.');
  }
  return content as T;
}

function post<T>(path: string, body: object, token?: string) {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) }, token);
}

export function login(email: string, password: string) {
  return post<Session>('/v1/auth/login', { email, password });
}

export function register(email: string, password: string, name: string) {
  return post<Session>('/v1/auth/register', { email, password, name });
}

export function logOut(token: string) {
  return request<void>('/v1/auth/logout', { method: 'POST' }, token);
}

export function fetchSpace(token: string) {
  return request<Snapshot>('/v1/space', {}, token);
}

export function createSpace(token: string, name: string) {
  return post<Snapshot>('/v1/space', { name }, token);
}

export function createInvite(token: string, spaceId: string) {
  return post<{ code: string; expires: number }>('/v1/invites', { spaceId }, token);
}

export function acceptInvite(token: string, code: string) {
  return post<Snapshot>('/v1/invites/accept', { code }, token);
}

export function leaveSpace(token: string, spaceId: string) {
  return request<void>(`/v1/space/membership?spaceId=${spaceId}`, { method: 'DELETE' }, token);
}

export function sendChange(token: string, change: Change) {
  return post<{ version: number }>('/v1/changes', change, token);
}

function mediaPath(spaceId: string, id: string) {
  return `/v1/spaces/${spaceId}/media/${id}`;
}

export function uploadMedia(token: string, spaceId: string, id: string, recordId: string, mime: string, bytes: ArrayBuffer) {
  return request<void>(`${mediaPath(spaceId, id)}?recordId=${recordId}`, {
    method: 'PUT', headers: { 'Content-Type': mime }, body: bytes,
  }, token);
}

export function mediaSource(spaceId: string, id: string, token: string) {
  return { uri: apiBase + mediaPath(spaceId, id), headers: { Authorization: `Bearer ${token}` } };
}

export function oauthChallenge() {
  return post<{ nonce: string }>('/v1/auth/oidc/challenge', {});
}

export function oauthLogin(idToken: string, nonce: string) {
  return post<Session>('/v1/auth/oidc', { idToken, nonce });
}

export function getProfile(token: string) {
  return request<Session['user']>('/v1/profile', {}, token);
}

export function updateProfile(token: string, name: string, avatar: number) {
  return request<Session['user']>('/v1/profile', { method: 'PUT', body: JSON.stringify({ name, avatar }) }, token);
}

export function putAvatar(token: string, mime: string, bytes: ArrayBuffer) {
  return request<Session['user']>('/v1/profile/image', { method: 'PUT', body: bytes, headers: { 'Content-Type': mime } }, token);
}

export function deleteAvatar(token: string) {
  return request<Session['user']>('/v1/profile/image', { method: 'DELETE' }, token);
}

export function avatarSource(person: Person, token: string, spaceId?: string) {
  const path = spaceId ? `/v1/spaces/${spaceId}/profiles/${person.id}/image` : '/v1/profile/image';
  return { uri: `${apiBase}${path}?v=${person.avatarVersion}`, headers: { Authorization: `Bearer ${token}` } };
}

function commentPath(spaceId: string, recordId: string) {
  return `/v1/spaces/${spaceId}/records/${recordId}/comments`;
}

export function getComments(token: string, spaceId: string, recordId: string) {
  return request<Comment[]>(commentPath(spaceId, recordId), {}, token);
}

export function postComment(token: string, spaceId: string, recordId: string, id: string, body: string) {
  return post<void>(commentPath(spaceId, recordId), { id, body }, token);
}

export function deleteComment(token: string, spaceId: string, recordId: string, id: string) {
  return request<void>(commentPath(spaceId, recordId) + '/' + id, { method: 'DELETE' }, token);
}
