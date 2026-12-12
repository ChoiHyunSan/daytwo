import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mediaMax } from '../src/services/media/media-types.ts';

test('native media keeps local files, rejects oversized picks, and forwards authenticated sources', async (t) => {
  const documents = mkdtempSync(join(tmpdir(), 'daytwo-media-test-'));
  t.after(() => rmSync(documents, { recursive: true, force: true }));

  class Directory {
    constructor(parent, name) { this.path = join(parent.path, name); }
    create({ idempotent, intermediates }) {
      assert.equal(idempotent, true);
      assert.equal(intermediates, true);
      mkdirSync(this.path, { recursive: true });
    }
  }

  class File {
    constructor(parent, name) {
      this.path = typeof parent === 'string' ? fileURLToPath(parent) : join(parent.path, name);
    }
    get exists() { return existsSync(this.path); }
    get size() { return statSync(this.path).size; }
    get uri() { return pathToFileURL(this.path).href; }
    copy(target) { copyFileSync(this.path, target.path); }
    delete() { rmSync(this.path); }
    write(bytes) { writeFileSync(this.path, bytes); }
    async arrayBuffer() { return Uint8Array.from(readFileSync(this.path)).buffer; }
  }

  const fileSystemModule = import.meta.resolve('expo-file-system');
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === './media-types' && context.parentURL?.endsWith('/src/services/media/media.native.ts')) {
        return next('./media-types.ts', context);
      }
      return next(specifier, context);
    },
    load(url, context, next) {
      if (url === fileSystemModule || url.startsWith(fileSystemModule + '?')) {
        return { format: 'module', source: '', shortCircuit: true };
      }
      return next(url, context);
    },
  });
  t.after(() => hook.deregister());
  t.mock.module('expo-file-system', { exports: { Directory, File, Paths: { document: { path: documents } } } });

  const media = await import('../src/services/media/media.native.ts');
  const picked = join(documents, 'picked.png');
  const original = Uint8Array.of(1, 3, 5);
  writeFileSync(picked, original);
  const asset = { uri: pathToFileURL(picked).href };
  await media.storeAsset(asset, 'photo', 'image/png');
  assert.equal(await media.localSource('photo', 'image/png'), pathToFileURL(join(documents, 'daytwo-media', 'photo.png')).href);
  assert.deepEqual(new Uint8Array(await media.readAsset('photo', 'image/png')), original);
  await media.writeAsset(Uint8Array.of(2, 4).buffer, 'photo', 'image/png');
  assert.deepEqual(new Uint8Array(await media.readAsset('photo', 'image/png')), Uint8Array.of(2, 4));
  assert.deepEqual(readFileSync(picked), Buffer.from(original));

  truncateSync(picked, mediaMax + 1);
  await assert.rejects(media.storeAsset(asset, 'big', 'image/png'), /25MB/);
  await assert.rejects(media.localSource('big', 'image/png'), /파일을 찾을 수 없어요/);
  await media.removeAsset('photo', 'image/png');
  await media.removeAsset('photo', 'image/png');
  await assert.rejects(media.localSource('photo', 'image/png'), /파일을 찾을 수 없어요/);
  const source = { uri: 'https://example.test/photo', headers: { Authorization: 'Bearer test-token' } };
  assert.deepEqual(await media.remoteSource(source), source);
  media.releaseSource(source.uri);
});

test('native reminders honor permissions, reconcile the local schedule, and recover after a bridge failure', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 6, 10, 0) });
  const platform = { OS: 'android' };
  const stored = new Map([['unrelated', { title: 'Other app reminder' }]]);
  const cancellations = [];
  const schedules = [];
  const channels = [];
  let granted = false;
  let grantedOnRequest = true;
  let requests = 0;
  let failNextSchedule = false;
  let handler;

  t.mock.module('react-native', { exports: { Platform: platform } });
  t.mock.module('expo-notifications', {
    exports: {
      setNotificationHandler: (value) => { handler = value; },
      AndroidImportance: { DEFAULT: 'default' },
      SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
      setNotificationChannelAsync: async (name, settings) => { channels.push({ name, ...settings }); },
      getPermissionsAsync: async () => ({ granted }),
      requestPermissionsAsync: async () => { requests++; granted = grantedOnRequest; return { granted }; },
      getAllScheduledNotificationsAsync: async () => [...stored].map(([identifier, content]) => ({ identifier, content })),
      cancelScheduledNotificationAsync: async (identifier) => {
        cancellations.push(identifier);
        stored.delete(identifier);
      },
      scheduleNotificationAsync: async (request) => {
        if (failNextSchedule) {
          failNextSchedule = false;
          throw new Error('bridge scheduling failed');
        }
        schedules.push(request);
        stored.set(request.identifier, request.content);
        return request.identifier;
      },
    },
  });

  const native = await import('../src/services/reminders/reminders.native.ts');
  assert.equal(native.reminderSupported, true);
  assert.deepEqual(await handler.handleNotification(), {
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  });
  assert.equal(await native.requestReminders(), true);
  assert.equal(await native.requestReminders(), true);
  assert.equal(requests, 1);
  assert.deepEqual(channels[0], { name: '기념일 알림', importance: 'default' });

  const empty = { dailyDiary: false, events: [], plans: [] };
  const anniversary = { id: 'anniversary', date: '2026-12-08', title: '기념일' };
  const datePlan = { id: 'date-plan', date: '2026-12-07', title: '데이트' };
  const plan = {
    dailyDiary: true,
    events: [anniversary, { id: 'past', date: '2026-12-06', title: '지난 알림' }],
    plans: [datePlan],
  };
  await native.scheduleReminders(plan);
  assert.deepEqual(schedules.map(({ content }) => [content.title, content.body]), [
    ['오늘의 데이로그', '오늘 함께한 순간을 데이로그로 남겨요.'],
    ['데이트', '오늘이 등록한 일정 날이에요.'],
    ['기념일', '내일이 기념일이에요.'],
    ['기념일', '오늘이 기념일이에요.'],
  ]);
  assert.deepEqual(schedules[0].trigger, { type: 'daily', hour: 21, minute: 0, channelId: 'anniversaries' });
  assert.deepEqual(schedules[1].trigger, { type: 'date', date: new Date(2026, 11, 7, 9), channelId: 'anniversaries' });
  await native.scheduleReminders(plan);
  assert.equal(schedules.length, 4);
  assert.deepEqual(cancellations, []);

  const changed = { ...plan, plans: [{ ...datePlan, title: '데이트 수정' }] };
  await native.scheduleReminders(changed);
  assert.deepEqual(cancellations, [schedules[1].identifier]);
  assert.equal(schedules.length, 5);
  assert.equal(schedules[4].content.title, '데이트 수정');

  platform.OS = 'ios';
  const previousChannelCount = channels.length;
  granted = false;
  grantedOnRequest = false;
  assert.equal(await native.requestReminders(), false);
  assert.equal(channels.length, previousChannelCount);
  await native.scheduleReminders(plan);
  assert.deepEqual([...stored.keys()], ['unrelated']);

  granted = true;
  failNextSchedule = true;
  const failed = native.scheduleReminders(plan);
  const retry = native.scheduleReminders(changed);
  await assert.rejects(failed, /bridge scheduling failed/);
  await retry;
  assert.equal(channels.length, previousChannelCount);
  assert.equal(stored.size, 5);
  assert.equal(stored.get(schedules[1].identifier).title, '데이트 수정');

  await native.scheduleReminders(empty);
  assert.deepEqual([...stored.keys()], ['unrelated']);
});

test('native SecureStore tokenStore persists, validates, and clears auth sessions', async (t) => {
  const vault = new Map();
  t.mock.module('expo-secure-store', {
    exports: {
      getItemAsync: async (key) => vault.get(key) ?? null,
      setItemAsync: async (key, value) => { vault.set(key, value); },
      deleteItemAsync: async (key) => { vault.delete(key); },
    },
  });

  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === './types' && context.parentURL?.endsWith('/src/services/auth/tokenStore.native.ts')) {
        return next('./types.ts', context);
      }
      return next(specifier, context);
    },
  });
  t.after(() => hook.deregister());

  const { tokenStore } = await import('../src/services/auth/tokenStore.native.ts');
  assert.equal(await tokenStore.load(), null);
  const session = {
    accessToken: 'acc',
    refreshToken: 'ref',
    user: { id: 'u1', displayName: '기연', email: 'ki@example.com' },
  };
  await tokenStore.save(session);
  assert.deepEqual(await tokenStore.load(), session);
  vault.set('daytwo.auth.session.v1', '{broken json');
  assert.equal(await tokenStore.load(), null);
  await tokenStore.clear();
  assert.equal(vault.size, 0);
});

test('native Google Sign-In adapter configures webClientId, returns idToken, and handles cancellation', async (t) => {
  let configured = null;
  let mode = 'success';
  let signedOut = 0;

  t.mock.module('@react-native-google-signin/google-signin', {
    exports: {
      statusCodes: { SIGN_IN_CANCELLED: 'CANCELLED' },
      isErrorWithCode: (err) => Boolean(err && typeof err === 'object' && 'code' in err),
      GoogleSignin: {
        configure: (opts) => { configured = opts; },
        hasPlayServices: async () => true,
        signIn: async () => {
          if (mode === 'cancelled-result') return { type: 'cancelled', data: null };
          if (mode === 'cancelled-error') throw Object.assign(new Error('cancel'), { code: 'CANCELLED' });
          if (mode === 'no-token') return { type: 'success', data: {} };
          if (mode === 'boom') throw new Error('network');
          return { type: 'success', data: { idToken: 'tok-google-1' } };
        },
        signOut: async () => {
          signedOut += 1;
          if (mode === 'signout-err') throw new Error('not signed in');
        },
      },
    },
  });

  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === '../../config/appVariant' && context.parentURL?.endsWith('/src/services/auth/googleAuth.native.ts')) {
        return next('../../config/appVariant.ts', context);
      }
      return next(specifier, context);
    },
  });
  t.after(() => hook.deregister());

  const auth = await import('../src/services/auth/googleAuth.native.ts');
  await assert.rejects(auth.signInWithGoogleIdToken(''), /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/);
  const result = await auth.signInWithGoogleIdToken('client-123.apps.googleusercontent.com');
  assert.deepEqual(result, { idToken: 'tok-google-1' });
  assert.deepEqual(configured, { webClientId: 'client-123.apps.googleusercontent.com' });

  mode = 'cancelled-result';
  await assert.rejects(auth.signInWithGoogleIdToken('client-123.apps.googleusercontent.com'), auth.GoogleSignInCancelledError);
  mode = 'cancelled-error';
  await assert.rejects(auth.signInWithGoogleIdToken('client-123.apps.googleusercontent.com'), auth.GoogleSignInCancelledError);
  mode = 'no-token';
  await assert.rejects(auth.signInWithGoogleIdToken('client-123.apps.googleusercontent.com'), /ID 토큰/);
  mode = 'boom';
  await assert.rejects(auth.signInWithGoogleIdToken('client-123.apps.googleusercontent.com'), /network/);

  mode = 'success';
  await auth.signOutGoogle();
  mode = 'signout-err';
  await auth.signOutGoogle();
  assert.equal(signedOut, 2);
});
