import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as api from './api';
import { readAsset, removeAsset } from './media';
import { emptySnapshot } from './model';
import type { Change, Pending, Session, Snapshot } from './model';
import { savedSession, saveSession } from './session';

type Cache = { snapshot: Snapshot; pending: Pending[] };
const emptyCache: Cache = { snapshot: emptySnapshot, pending: [] };
const key = (userId: string) => `dotoriday.workspace.${userId}.v1`;

function describe(error: unknown) {
  return error instanceof Error ? error.message : '공유 변경을 보낼 수 없어요.';
}

async function disposeFiles(files: Record<string, string>) {
  await Promise.allSettled(Object.entries(files).map(([id, mime]) => removeAsset(id, mime)));
}

export function useWorkspace() {
  const [session, setSession] = useState<Session | null>(null);
  const [cache, setCache] = useState(emptyCache);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [issue, setIssue] = useState('');
  const identity = useRef<Session | null>(null);
  const value = useRef(emptyCache);
  const operations = useRef<Promise<unknown>>(Promise.resolve());

  const serial = useCallback(<T,>(operation: () => Promise<T>) => {
    const result = operations.current.then(operation);
    operations.current = result.catch(() => {});
    return result;
  }, []);

  const persist = useCallback(async (next: Cache, owner: Session) => {
    if (identity.current?.token !== owner.token) return;
    await AsyncStorage.setItem(key(owner.user.id), JSON.stringify(next));
    value.current = next;
    setCache(next);
  }, []);

  const clearSession = useCallback(async (wipeCache: boolean) => {
    const owner = identity.current;
    await saveSession(null);
    if (owner && wipeCache) {
      await AsyncStorage.removeItem(key(owner.user.id));
      await disposeFiles(Object.assign({}, ...value.current.pending.map(({ uploads }) => uploads)));
    }
    identity.current = null;
    value.current = emptyCache;
    setCache(emptyCache);
    setSession(null);
    setOnline(true);
  }, []);

  const hydrateSession = useCallback(async (owner: Session | null) => {
    const disk = owner && await AsyncStorage.getItem(key(owner.user.id));
    value.current = disk ? JSON.parse(disk) as Cache : emptyCache;
    identity.current = owner;
    setCache(value.current);
    setSession(owner);
  }, []);

  useEffect(() => {
    void savedSession().then(hydrateSession).catch(() => {
      setIssue('이전에 사용하던 로그인 정보를 열 수 없어요.');
    }).finally(() => setLoading(false));
  }, [hydrateSession]);

  const installSession = useCallback(async (owner: Session) => serial(async () => {
    await saveSession(owner);
    await hydrateSession(owner);
    setIssue('');
    setOnline(true);
  }), [hydrateSession, serial]);

  const updateIdentity = useCallback((user: Session['user']) => serial(async () => {
    const owner = identity.current;
    if (!owner || owner.user.id !== user.id) return;
    const next = { ...owner, user };
    await saveSession(next);
    identity.current = next;
    setSession(next);
  }), [serial]);

  const reset = useCallback(() => serial(async () => {
    const owner = identity.current;
    if (owner) await api.logOut(owner.token).catch(() => {});
    await clearSession(true);
    setIssue('');
  }), [clearSession, serial]);

  const refresh = useCallback(async (owner: Session, { throwOnError = false } = {}) => {
    if (identity.current?.token !== owner.token) return;
    const snapshot = await api.fetchSpace(owner.token);
    const gone = value.current.pending.filter(({ change }) => change.spaceId !== snapshot.space?.id);
    const pending = value.current.pending.map((item) => gone.includes(item)
      ? { ...item, conflict: false, issue: '공유 공간이 종료되었거나 연결이 해제되었어요.' } : item);
    await persist({ snapshot, pending }, owner);
    setOnline(true);
    setIssue('');

    for (const item of value.current.pending) {
      if (item.issue) continue;
      const { change, uploads } = item;
      try {
        for (const [id, mime] of Object.entries(uploads)) {
          await api.uploadMedia(owner.token, change.spaceId, id, change.id, mime, await readAsset(id, mime));
        }
        await api.sendChange(owner.token, change);
        const updated = await api.fetchSpace(owner.token);
        await persist({
          snapshot: updated,
          pending: value.current.pending.filter(({ change: pendingChange }) => pendingChange.mutationId !== change.mutationId),
        }, owner);
        await disposeFiles(uploads);
      } catch (error) {
        if (error instanceof api.ApiError && (error.status === 0 || error.status >= 500 || error.status === 401)) throw error;
        const conflict = error instanceof api.ApiError && error.code === 'VERSION_CONFLICT';
        const pending = value.current.pending.map((queued) => queued.change.mutationId === change.mutationId
          ? { ...queued, conflict, issue: describe(error) } : queued);
        await persist({ ...value.current, pending }, owner);
        if (throwOnError) throw error;
      }
    }
  }, [persist]);

  const sync = useCallback(() => {
    if (!identity.current) return Promise.resolve();
    return serial(async () => {
      const owner = identity.current;
      if (!owner) return;
      setSyncing(true);
      try {
        await refresh(owner);
      } catch (error) {
        if (error instanceof api.ApiError && error.status === 401) {
          await clearSession(false);
        } else {
          setOnline(false);
        }
        setIssue(describe(error));
      } finally {
        setSyncing(false);
      }
    });
  }, [clearSession, refresh, serial]);

  useEffect(() => {
    if (!session) return;
    void sync();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void sync();
    }, 8000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => { clearInterval(timer); listener.remove(); };
  }, [session, sync]);

  function queue(change: Change, uploads: Record<string, string>) {
    return serial(async () => {
      const owner = identity.current;
      if (!owner || value.current.snapshot.space?.id !== change.spaceId) throw new Error('공유 공간을 다시 열어 주세요.');
      if (value.current.pending.some((item) => item.change.id === change.id && item.change.spaceId === change.spaceId)) {
        throw new Error('이 기록의 이전 변경을 먼저 확인해 주세요.');
      }
      await persist({ ...value.current, pending: [...value.current.pending, { change, uploads }] }, owner);
    }).then(sync);
  }

  function replaceSnapshot(action: (token: string) => Promise<Snapshot>) {
    return serial(async () => {
      const owner = identity.current;
      if (!owner) throw new Error('먼저 로그인해 주세요.');
      const snapshot = await action(owner.token);
      await persist({ ...value.current, snapshot }, owner);
      setOnline(true);
      setIssue('');
    });
  }

  function resolve(item: Pending, retry: boolean) {
    return serial(async () => {
      const owner = identity.current;
      if (!owner) return;
      const pending = value.current.pending.filter(({ change }) => change.mutationId !== item.change.mutationId);
      if (retry) {
        const latest = value.current.snapshot.records.find(({ id }) => id === item.change.id);
        if (value.current.snapshot.space?.id !== item.change.spaceId) throw new Error('공유 공간에 접근할 수 없어요.');
        if (item.conflict && !latest) throw new Error('다른 기기에서 이미 삭제한 기록이에요.');
        pending.push({
          change: item.conflict
            ? { ...item.change, expectedVersion: latest?.version ?? 0, mutationId: randomUUID() } : item.change,
          uploads: item.uploads,
        });
      }
      await persist({ ...value.current, pending }, owner);
      if (!retry) await disposeFiles(item.uploads);
    }).then(sync);
  }

  return {
    session, loading, online, syncing, issue, snapshot: cache.snapshot, pending: cache.pending,
    installSession, updateIdentity, reset, sync, queue, replaceSnapshot, resolve,
  };
}
