export const kinds = ['event', 'album', 'place', 'plan'] as const;
export type Kind = typeof kinds[number];

export const moods = ['happy', 'excited', 'okay', 'disappointed', 'sad'] as const;
export type Mood = typeof moods[number];
export const planStates = ['wish', 'want', 'scheduled', 'done'] as const;
export type PlanState = typeof planStates[number];
export const planCategories = ['go', 'eat', 'do'] as const;
export type PlanCategory = typeof planCategories[number];

export type RecordData = {
  kind: Kind;
  title: string;
  date: string;
  note: string;
  location: string;
  annual: boolean;
  visited: boolean;
  media: string[];
  mood?: Mood;
  draft?: boolean;
  planStatus?: PlanState;
  planCategory?: PlanCategory;
  favorite?: boolean;
  planId?: string;
};

export type Entry = RecordData & { id: string; version: number };

export type Profile = { name: string; startDate: string; avatars?: [number, number] };
export type Journal = {
  profile: Profile;
  records: Entry[];
  media: Record<string, string>;
  reminders: boolean;
  diaryReminder?: boolean;
  planReminders?: boolean;
};

export type Person = { id: string; name: string; avatar: number; avatarMime: string | null; avatarVersion: number };
export type Comment = { id: string; authorId: string; body: string; createdAt: string };

export type Space = {
  id: string;
  name: string;
  owner: string;
  members: Person[];
};
export type Snapshot = { space: Space | null; records: Entry[]; media: Record<string, string> };
export type Session = { token: string; user: Person & { email: string } };
export type Change = {
  spaceId: string;
  mutationId: string;
  id: string;
  expectedVersion: number;
  record: RecordData | null;
};
export type Pending = { change: Change; uploads: Record<string, string>; issue?: string; conflict?: boolean };

export const emptyJournal: Journal = {
  profile: { name: '', startDate: '' },
  records: [],
  media: {},
  reminders: false,
};

export const emptySnapshot: Snapshot = { space: null, records: [], media: {} };
export const dayMs = 86_400_000;

export function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateTime(value: string) {
  return Date.parse(value + 'T00:00:00.000Z');
}

export function validDate(value: string) {
  const time = dateTime(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === value;
}

export function dateLabel(date: string) {
  return date.replace(/-/g, '. ');
}

export function dateInput(value: string) {
  const full = value.trim().match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*$/);
  if (full && /[^0-9-]/.test(value.trim())) {
    return [full[1], full[2].padStart(2, '0'), full[3].padStart(2, '0')].join('-');
  }
  const digits = value.replace(/[^0-9]/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('-');
}

export function daysBetween(from: string, to: string) {
  return Math.round((dateTime(to) - dateTime(from)) / dayMs);
}

export function plusDays(date: string, days: number) {
  return new Date(dateTime(date) + days * dayMs).toISOString().slice(0, 10);
}

export function anniversaryIn(date: string, year: number) {
  const candidate = String(year) + date.slice(4);
  return validDate(candidate) ? candidate : String(year) + '-02-28';
}

export function counter(start: string, today: string) {
  const elapsed = daysBetween(start, today);
  return elapsed < 0 ? `D−${-elapsed}` : `D+${elapsed + 1}`;
}

export function countdown(date: string, today: string) {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'D-day';
  return diff > 0 ? `D−${diff}` : `D+${-diff}`;
}

export type Occasion = { id: string; title: string; date: string };

export function upcoming(start: string, records: Entry[], today: string) {
  const year = Number(today.slice(0, 4));
  const entries: Occasion[] = [];
  for (const record of records) {
    if (record.kind !== 'event') continue;
    if (!record.annual || record.date >= today) {
      entries.push({ id: record.id, title: record.title, date: record.date });
      continue;
    }
    const date = anniversaryIn(record.date, year);
    entries.push({
      id: record.id, title: record.title,
      date: date >= today ? date : anniversaryIn(record.date, year + 1),
    });
  }

  if (start && validDate(start)) {
    const elapsed = Math.max(1, daysBetween(start, today) + 1);
    const milestone = Math.ceil(elapsed / 100) * 100;
    for (const days of [milestone, milestone + 100]) {
      entries.push({ id: `days-${days}`, title: `함께한 지 ${days}일`, date: plusDays(start, days - 1) });
    }
    let anniversaryYear = Math.max(year, Number(start.slice(0, 4)) + 1);
    if (anniversaryIn(start, anniversaryYear) < today) anniversaryYear++;
    entries.push({
      id: `year-${anniversaryYear}`,
      title: `${anniversaryYear - Number(start.slice(0, 4))}주년`,
      date: anniversaryIn(start, anniversaryYear),
    });
  }
  return entries.filter(({ date }) => date >= today).sort((a, b) => a.date.localeCompare(b.date));
}

export function makeDraft(kind: Kind, today: string): RecordData {
  return { kind, title: '', date: today, note: '', location: '', annual: false, visited: false, media: [] };
}

export function entryContent(entry: Entry): RecordData {
  const { id, version, ...content } = entry;
  void id;
  void version;
  return content;
}


export function eligibleDiaries(entries: Entry[]) {
  return entries.filter(({ kind, draft }) => kind === 'album' && !draft);
}

export function chooseAcorns(
  entries: Entry[], history: string[], previous: string[], random: () => number = Math.random,
) {
  const unique = [...new Map(eligibleDiaries(entries).map((entry) => [entry.id, entry])).values()];
  const seen = new Set(history.filter((id) => unique.some((entry) => entry.id === id)));
  let pool = unique.filter(({ id }) => !seen.has(id));
  if (!pool.length) {
    seen.clear();
    const different = unique.filter(({ id }) => !previous.includes(id));
    pool = different.length ? different : unique;
  }
  if (!pool.length) return { drawn: [], history: [] };
  const count = 1 + Math.floor(random() * Math.min(3, pool.length));
  const remaining = [...pool];
  const drawn: Entry[] = [];
  for (let index = 0; index < count; index++) {
    const [entry] = remaining.splice(Math.floor(random() * remaining.length), 1);
    drawn.push(entry);
    seen.add(entry.id);
  }
  return { drawn, history: [...seen] };
}

export function calendarMonth(first: string) {
  const month = new Date(dateTime(first));
  const start = plusDays(first, -month.getUTCDay());
  return Array.from({ length: 42 }, (_, index) => plusDays(start, index));
}

export function shiftMonth(first: string, offset: number) {
  const month = new Date(dateTime(first));
  month.setUTCMonth(month.getUTCMonth() + offset, 1);
  return month.toISOString().slice(0, 10);
}
