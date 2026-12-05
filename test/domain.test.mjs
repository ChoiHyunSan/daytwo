import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  anniversaryIn, calendarMonth, chooseAcorns, countdown, counter, dateInput, dateLabel, dateTime,
  daysBetween, eligibleDiaries, emptyJournal, emptySnapshot, entryContent, kinds, localDate,
  makeDraft, moods, planCategories, planStates, plusDays, shiftMonth, upcoming, validDate,
} from '../src/model.ts';
import { assetMime, assetName, mediaMax } from '../src/media-types.ts';

const entry = (id, kind = 'album', fields = {}) => ({
  id, version: 1, ...makeDraft(kind, '2026-12-06'), title: id, ...fields,
});

test('civil dates remain stable across month, leap day and daylight saving boundaries', () => {
  assert.equal(localDate(new Date(2026, 0, 2, 23, 59)), '2026-01-02');
  assert.match(localDate(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(dateTime('2026-01-01'), Date.UTC(2026, 0, 1));
  assert.equal(dateInput('2026년 8월 27일'), '2026-08-27');
  assert.equal(dateInput('20260827123'), '2026-08-27');
  assert.equal(dateInput('2026-08'), '2026-08');
  assert.equal(dateInput('2026-08-2'), '2026-08-2');
  assert.equal(dateInput(''), '');
  assert.equal(dateLabel('2026-08-27'), '2026. 08. 27');
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2025-02-29'), false);
  assert.equal(validDate('2026-14-01'), false);
  assert.equal(validDate('2026-2-3'), false);
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);
  assert.equal(daysBetween('2026-03-09', '2026-03-07'), -2);
  assert.equal(plusDays('2024-02-28', 1), '2024-02-29');
  assert.equal(plusDays('2026-12-31', 1), '2027-01-01');
  assert.equal(anniversaryIn('2024-02-29', 2027), '2027-02-28');
  assert.equal(anniversaryIn('2024-02-29', 2028), '2028-02-29');
  assert.equal(counter('2026-03-07', '2026-03-07'), 'D+1');
  assert.equal(counter('2026-03-07', '2026-03-05'), 'D−2');
  assert.equal(countdown('2026-03-07', '2026-03-07'), 'D-day');
  assert.equal(countdown('2026-03-06', '2026-03-07'), 'D+1');
  assert.equal(countdown('2026-03-08', '2026-03-07'), 'D−1');
  assert.equal(shiftMonth('2026-12-01', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-01-01', -1), '2025-12-01');
  assert.equal(calendarMonth('2026-12-01')[0], '2026-11-29');
  assert.equal(calendarMonth('2026-12-01').at(-1), '2027-01-09');
});

test('annual, one-off and relationship milestones are ordered and skip expired entries', () => {
  const today = '2026-12-06';
  const result = upcoming('2026-04-03', [
    entry('기념일', 'event', { date: '2026-12-07' }),
    entry('올해 생일', 'event', { date: '2024-12-09', annual: true }),
    entry('내년 생일', 'event', { date: '2024-12-04', annual: true }),
    entry('지난 약속', 'event', { date: '2026-12-01' }),
    entry('일기'),
  ], today);
  assert.deepEqual(result.slice(0, 2).map(({ title, date }) => [title, date]), [
    ['기념일', '2026-12-07'], ['올해 생일', '2026-12-09'],
  ]);
  assert.equal(result.find(({ id }) => id === 'days-300').date, '2027-01-27');
  assert.equal(result.find(({ id }) => id === 'year-2027').date, '2027-04-03');
  assert.equal(result.find(({ id }) => id === '내년 생일').date, '2027-12-04');
  assert.deepEqual(upcoming('', [], today), []);
  assert.deepEqual(upcoming('bad date', [], today), []);
  assert.equal(upcoming('2026-12-10', [], today)[0].date, '2027-03-19');
  assert.equal(upcoming('2024-12-03', [], today).find(({ id }) => id.startsWith('year')).date, '2027-12-03');
});

test('one acorn per completed diary, unique draws and avoidance of the preceding draw', () => {
  const entries = [
    entry('a'), entry('b'), entry('c'), entry('d'),
    entry('draft', 'album', { draft: true }),
    entry('plan', 'plan'),
    entry('b'),
  ];
  assert.equal(eligibleDiaries(entries.slice(0, -1)).length, 4);
  assert.equal(eligibleDiaries([entry('a'), entry('b')]).length, 2);
  assert.deepEqual(chooseAcorns([], ['expired'], []), { drawn: [], history: [] });
  const first = chooseAcorns(entries, ['deleted'], [], () => 0.99);
  assert.deepEqual(first.drawn.map(({ id }) => id), ['d', 'c', 'b']);
  assert.equal(new Set(first.history).size, 3);
  const second = chooseAcorns(entries, first.history, first.history, () => 0);
  assert.deepEqual(second.drawn.map(({ id }) => id), ['a']);
  const retry = chooseAcorns(entries, second.history, ['a'], () => 0);
  assert.deepEqual(retry.drawn.map(({ id }) => id), ['b']);
  const only = chooseAcorns([entry('a')], ['a'], ['a'], () => 0);
  assert.deepEqual(only.drawn.map(({ id }) => id), ['a']);
});

test('local draft and plan metadata survive record editing', () => {
  assert.deepEqual(planStates, ['wish', 'want', 'scheduled', 'done']);
  assert.deepEqual(planCategories, ['go', 'eat', 'do']);
  assert.deepEqual(moods, ['happy', 'excited', 'okay', 'disappointed', 'sad']);
  assert.equal(kinds.length, 4);
  assert.equal(emptyJournal.records.length, 0);
  assert.equal(emptySnapshot.space, null);
  assert.deepEqual(entryContent(entry('sample', 'album', { mood: 'happy', planId: 'plan' })), {
    ...makeDraft('album', '2026-12-06'), title: 'sample', mood: 'happy', planId: 'plan',
  });
});

test('media type detection accepts library formats and rejects oversized or unknown files', () => {
  assert.equal(assetMime({ uri: 'file:///a.JPG', fileName: 'a.JPG' }), 'image/jpeg');
  assert.equal(assetMime({ uri: 'file:///movie.mov' }), 'video/quicktime');
  assert.equal(assetMime({ uri: 'content://a', mimeType: 'image/heif' }), 'image/heic');
  assert.equal(assetMime({ uri: 'content://a', mimeType: 'image/avif' }), 'image/avif');
  assert.equal(assetMime({ uri: 'file:///a.jpg', mimeType: 'unknown', fileSize: mediaMax }), 'image/jpeg');
  assert.throws(() => assetMime({ uri: 'content://no-extension' }));
  assert.throws(() => assetMime({ uri: 'file:///a.mp4', fileSize: mediaMax + 1 }));
  assert.equal(assetName('123', 'image/png'), '123.png');
  assert.equal(assetName('456', 'video/mp4'), '456.mp4');
});
