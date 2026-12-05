import { randomUUID } from 'expo-crypto';
import { useFonts } from 'expo-font';
import { ChevronLeft, Info, MapPin, UsersRound } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, AppState, Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { EntryEditor, ProfileEditor } from './src/Editor';
import { RecordsScreen } from './src/JournalScreens';
import { art, Drawing } from './src/art';
import { AccountEditor, CommentsEditor } from './src/CoupleDetails';
import { ForestCalendar, ForestDiary, ForestHome, ForestSplash, ForestTree, grassTone, sky } from './src/ForestScreens';
import type { Mode } from './src/JournalScreens';
import { removeAsset } from './src/media';
import { daysBetween, eligibleDiaries, entryContent, localDate, upcoming } from './src/model';
import type { Entry, Kind, RecordData } from './src/model';
import { reminderSupported, requestReminders, scheduleReminders } from './src/reminders';
import { Plans } from './src/Plans';
import { Together } from './src/Together';
import { Button, colors, fonts, IconButton, Notice, Sheet, SwitchRow, ui } from './src/ui';
import { useJournal } from './src/useJournal';
import { useWorkspace } from './src/useWorkspace';

const tabs = [
  { id: 'home', title: '홈', icon: art.home },
  { id: 'calendar', title: '캘린더', icon: art.calendar },
  { id: 'tree', title: '나무', icon: art.treeIcon },
  { id: 'diary', title: '다이어리', icon: art.diary },
] as const;
type Tab = typeof tabs[number]['id'] | 'together' | 'place' | 'event' | 'plans' | 'wish';
type Editing = { kind: Kind; mode: Mode; date: string; spaceId?: string; entry?: Entry; defaults?: Partial<RecordData> };
const titles: Record<Tab, string> = {
  home: '도토리데이', calendar: '캘린더', tree: '나무', diary: '다이어리', together: '함께', place: '장소', event: '기념일', plans: '행복한 약속 목록', wish: '소원 상자',
};

function useToday() {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const tick = () => setToday(localDate());
    const timer = setInterval(tick, 20_000);
    const state = AppState.addEventListener('change', (next) => { if (next === 'active') tick(); });
    return () => { clearInterval(timer); state.remove(); };
  }, []);
  return today;
}

function TabBar({ current, open }: { current: Tab; open: (tab: Tab) => void }) {
  return (
    <View style={styles.tabBar}>
      {tabs.map(({ id, title, icon }) => (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: id === current }}
          onPress={() => open(id)} style={({ pressed }) => [styles.tab, id === current && styles.tabActive, pressed && ui.dim]}>
          <Drawing source={icon} size={28} />
          <Text style={[styles.tabLabel, id === current && styles.tabLabelActive]}>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function AppContent() {
  const [tab, setTab] = useState<Tab>('home');
  const [mode, setMode] = useState<Mode>('mine');
  const [treeMode, setTreeMode] = useState<Mode>('mine');
  const [profile, setProfile] = useState(false);
  const [settings, setSettings] = useState(false);
  const [account, setAccount] = useState(false);
  const [comments, setComments] = useState<Entry>();
  const [info, setInfo] = useState(false);
  const [reward, setReward] = useState(false);
  const [editing, setEditing] = useState<Editing>();
  const [notificationIssue, setNotificationIssue] = useState('');
  const today = useToday();
  const { journal, loading, loadError, load, update } = useJournal();
  const workspace = useWorkspace();
  const space = workspace.snapshot.space;
  const occasions = useMemo(() => upcoming(journal.profile.startDate, journal.records, today),
    [journal.profile.startDate, journal.records, today]);
  const diary = useMemo(() => [
    ...journal.records.filter(({ kind }) => kind === 'album').map((record) => ({ record, shared: false })),
    ...workspace.snapshot.records.filter(({ kind }) => kind === 'album').map((record) => ({ record, shared: true })),
  ], [journal.records, workspace.snapshot.records]);
  const treeEntries = diary.filter(({ shared }) => shared === (treeMode === 'shared') && (treeMode === 'mine' || !!space));
  const acorns = eligibleDiaries(treeEntries.map(({ record }) => record)).length;
  const elapsed = journal.profile.startDate ? daysBetween(journal.profile.startDate, today) + 1 : 0;
  const sharedOccasions = useMemo(() => upcoming('', workspace.snapshot.records, today), [workspace.snapshot.records, today]);

  const literalOccasions = [...journal.records, ...workspace.snapshot.records].filter(({ kind }) => kind === 'event');
  const displayedOccasions = [...new Map([...literalOccasions, ...occasions, ...sharedOccasions]
    .map((occasion) => [occasion.id + occasion.date, occasion])).values()];
  const alertPlan = JSON.stringify([...occasions, ...sharedOccasions].sort((left, right) => left.date.localeCompare(right.date)));
  const planAlerts = JSON.stringify([...journal.records, ...workspace.snapshot.records]
    .filter(({ kind, planStatus, date }) => kind === 'plan' && planStatus === 'scheduled' && date >= today)
    .map(({ id, title, date }) => ({ id, title, date })));
  useEffect(() => {
    if (loading || loadError) return;
    void scheduleReminders({ events: journal.reminders ? JSON.parse(alertPlan) : [],
      dailyDiary: !!journal.diaryReminder, plans: journal.planReminders ? JSON.parse(planAlerts) : [],
    }).catch(() => {
      setNotificationIssue('기념일 알림을 업데이트할 수 없어요.');
    });
  }, [journal.reminders, journal.diaryReminder, journal.planReminders, alertPlan, planAlerts, loading, loadError]);

  function open(target: Tab, scope?: Mode) {
    setTab(target);
    if (scope) setMode(scope);
  }

  function edit(kind: Kind, entry?: Entry, access = mode, date = today, defaults?: Partial<RecordData>) {
    if (access === 'shared' && workspace.pending.some(({ change }) => change.id === entry?.id && change.spaceId === space?.id)) {
      open('together');
      return;
    }
    setEditing({ kind, entry, date, mode: access, spaceId: space?.id, defaults });
  }

  async function saveEntry(edit: Editing, record: RecordData | null, files: Record<string, string> = {}) {
    const id = edit.entry?.id ?? randomUUID();
    if (edit.mode === 'shared' && !record?.draft) {
      if (!edit.spaceId || edit.spaceId !== space?.id) throw new Error('공유 공간이 바뀌었어요. 다시 열어 주세요.');
      await workspace.queue({
        spaceId: edit.spaceId, id, mutationId: randomUUID(), expectedVersion: edit.entry?.version ?? 0, record,
      }, files);
      return;
    }
    const removed = (edit.entry?.media ?? []).filter((key) => !record?.media.includes(key));
    const mime = Object.fromEntries(removed.map((key) => [key, journal.media[key]]));
    await update((current) => {
      const nextRecords = current.records.filter((entry) => entry.id !== id);
      if (record) nextRecords.push({ ...record, id, version: (edit.entry?.version ?? 0) + 1 });
      const media = { ...current.media, ...files };
      removed.forEach((key) => delete media[key]);
      return { ...current, records: nextRecords, media };
    });
    await Promise.allSettled(removed.filter((key) => mime[key]).map((key) => removeAsset(key, mime[key])));
    if (record?.kind === 'album' && !record.draft && (!edit.entry || edit.entry.draft)) setReward(true);
  }

  async function reminders(field: 'reminders' | 'diaryReminder' | 'planReminders', enabled: boolean) {
    setNotificationIssue('');
    try {
      if (enabled && !await requestReminders()) {
        setNotificationIssue('기기 설정에서 도토리데이 알림 권한을 허용해 주세요.');
        return;
      }
      await update((value) => ({ ...value, [field]: enabled }));
    } catch {
      setNotificationIssue('알림을 설정할 수 없어요.');
    }
  }

  const shared = mode === 'shared';
  const remote = editing?.mode === 'shared' && editing.spaceId && workspace.session
    ? { spaceId: editing.spaceId, token: workspace.session.token } : undefined;

  const forest = tab === 'home' || tab === 'tree';
  const secondary = tab === 'together' || tab === 'place' || tab === 'event' || tab === 'plans' || tab === 'wish';
  const editDiary = ({ record, shared }: { record: Entry; shared: boolean }) => edit('album', record, shared ? 'shared' : 'mine');
  const todayDiary = diary.find(({ record, shared }) => !shared && !record.draft && record.date === today);
  const writeDiary = (date = today) => edit('album', undefined, 'mine', date);
  const planRecords = shared && space ? workspace.snapshot.records : journal.records;
  const planAccess = shared && space ? 'shared' : 'mine';
  const planEdit = (entry?: Entry) => edit('plan', entry, planAccess, today,
    { planStatus: tab === 'wish' ? 'wish' : 'want' });

  const linkedId = editing?.entry?.planId;
  const linkedPlan = linkedId ? [...journal.records, ...workspace.snapshot.records].find((item) => item.kind === 'plan' && item.id === linkedId) : undefined;

  return (
    <SafeAreaView style={[styles.safe, forest && styles.sky]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.app}>
        <View style={styles.header}>
          <View style={styles.brand}>
            {secondary && <IconButton label="홈으로 돌아가기" icon={ChevronLeft} onPress={() => open('home')} />}
            <Text accessibilityRole="header" style={styles.brandText}>{tab === 'home' ? '도토리\n데이' : titles[tab]}</Text>
            {tab === 'home' && <Drawing source={art.acorn} size={31} />}
          </View>
          <Pressable accessibilityLabel="설정" accessibilityRole="button" onPress={() => setSettings(true)} style={styles.settingsIcon}>
            <Drawing source={art.settings} size={31} />
          </Pressable>
        </View>
        <View style={[styles.body, tab === 'home' && styles.grass]}>
          {loading ? <View style={styles.center}><ActivityIndicator color={colors.forest} /></View>
            : loadError ? <View style={styles.fallback}>
              <Notice text="기기에 저장된 기록을 불러올 수 없어요." error />
              <Button title="다시 불러오기" onPress={() => void load()} />
            </View>
              : tab === 'diary' ? <ForestDiary entries={diary} acorns={acorns} session={workspace.session} space={space}
                  mine={journal.media} shared={workspace.snapshot.media} edit={editDiary}
                  add={(share) => edit('album', undefined, share ? 'shared' : 'mine')}
                  connect={() => open('together')} comments={setComments} />
              : tab === 'plans' || tab === 'wish' ? (
                <View style={styles.body}>
                  {space && <View style={styles.scopeLine}>
                    <Button title="내 약속" variant={mode === 'mine' ? 'primary' : 'outline'} onPress={() => setMode('mine')} />
                    <Button title="우리 약속" variant={mode === 'shared' ? 'primary' : 'outline'} onPress={() => setMode('shared')} />
                  </View>}
                  <Plans key={tab} wishes={tab === 'wish'} entries={planRecords} add={() => planEdit()} edit={planEdit}
                    shared={planAccess === 'shared'} switchView={() => open(tab === 'wish' ? 'plans' : 'wish')}
                    update={(entry, change) => saveEntry({ kind: 'plan', entry, date: entry.date, mode: planAccess, spaceId: space?.id },
                      entryContent({ ...entry, ...change }))}
                    write={(plan) => edit('album', undefined, planAccess, plan.date || today, { title: plan.title, planId: plan.id })} />
                </View>
              )
              : tab === 'place' || tab === 'event' ? <RecordsScreen key={tab} kind={tab} mode={mode} select={setMode} space={space}
                  records={shared ? workspace.snapshot.records : journal.records}
                  media={shared ? workspace.snapshot.media : journal.media}
                  token={workspace.session?.token} add={() => edit(tab)} edit={(entry) => edit(tab, entry)}
                  openTogether={() => open('together')} />
              : (
                <ScrollView key={tab} keyboardShouldPersistTaps="handled" contentContainerStyle={tab === 'together' ? styles.scroll : styles.forestScroll}>
                  {tab === 'home' && <ForestHome profile={journal.profile} today={today} acorns={acorns}
                    editProfile={() => setProfile(true)} write={() => todayDiary ? editDiary(todayDiary) : writeDiary()} todayWritten={!!todayDiary} tree={() => open('tree')}
                    calendar={() => open('calendar')} diary={() => open('diary')} plans={() => open('plans', 'mine')} />}
                  {tab === 'tree' && <>
                    {space && <View style={styles.scopeLine}>
                      <Button title="내 나무" variant={treeMode === 'mine' ? 'primary' : 'outline'} onPress={() => setTreeMode('mine')} />
                      <Button title="우리 나무" variant={treeMode === 'shared' ? 'primary' : 'outline'} onPress={() => setTreeMode('shared')} />
                    </View>}
                    <ForestTree key={treeMode} entries={treeEntries} days={elapsed} open={editDiary}
                      write={() => edit('album', undefined, treeMode === 'shared' && space ? 'shared' : 'mine')} />
                  </>}
                  {tab === 'calendar' && <ForestCalendar today={today} entries={diary.filter(({ record }) => !record.draft)} occasions={displayedOccasions}
                    add={writeDiary} edit={editDiary} mine={journal.media} shared={workspace.snapshot.media}
                    session={workspace.session} space={space} />}
                  {tab === 'together' && <Together space={workspace} openShared={() => open('event', 'shared')} editProfile={() => setAccount(true)} />}
                </ScrollView>
              )}
        </View>
        <TabBar current={tab} open={open} />
      </View>
      {profile && (
        <ProfileEditor profile={journal.profile} today={today} close={() => setProfile(false)}
          save={(profile) => update((current) => ({ ...current, profile }))} />
      )}
      {settings && (
        <Sheet title="설정" close={() => setSettings(false)}>
          <View style={styles.profileBanner}>
            <Image source={art.portrait} accessible={false} style={styles.portrait} />
            <Text style={ui.label}>{journal.profile.name || '우리 ♥'}</Text>
          </View>
          <Button title={journal.profile.startDate ? `기념일 ${journal.profile.startDate}` : '기념일 설정'}
            variant="outline" disabled={loading || loadError}
            onPress={() => { setSettings(false); setProfile(true); }} />
          {reminderSupported && (
            <SwitchRow label="디데이 알림" detail="전날과 당일 오전 9시에 알려요."
              enabled={journal.reminders} onChange={(enabled) => void reminders('reminders', enabled)} />
          )}
          {reminderSupported && <SwitchRow label="일기 쓰기 알림" detail="매일 오후 9시에 알려요."
            enabled={!!journal.diaryReminder} onChange={(enabled) => void reminders('diaryReminder', enabled)} />}
          {reminderSupported && <SwitchRow label="예정된 데이트 알림" detail="예정된 약속 전날과 당일에 알려요."
            enabled={!!journal.planReminders} onChange={(enabled) => void reminders('planReminders', enabled)} />}
          <Button title="커플 연결과 내 프로필" icon={UsersRound} variant="outline" onPress={() => { setSettings(false); open('together'); }} />
          <Button title="기념일 기록" variant="outline" onPress={() => { setSettings(false); open('event', 'mine'); }} />
          <Button title="장소 기록" icon={MapPin} variant="outline" onPress={() => { setSettings(false); open('place', 'mine'); }} />
          <Button title="소원 상자" variant="outline" onPress={() => { setSettings(false); open('wish', 'mine'); }} />
          <Button title="앱 정보" icon={Info} variant="outline" onPress={() => { setSettings(false); setInfo(true); }} />
          {notificationIssue && <Notice text={notificationIssue} error />}
        </Sheet>
      )}
      {info && <Sheet title="도토리데이" close={() => setInfo(false)}><Text style={ui.muted}>사랑을 기록하는 우리의 작은 숲</Text></Sheet>}
      {account && workspace.session && (
        <AccountEditor session={workspace.session} close={() => setAccount(false)} done={workspace.updateIdentity} />
      )}
      {comments && workspace.session && space && (
        <CommentsEditor entry={comments} session={workspace.session} space={space} close={() => setComments(undefined)} />
      )}
      {reward && !editing && <Sheet title="오늘의 추억이 도토리가 되었어요!" close={() => setReward(false)}>
        <View style={styles.profileBanner}><Drawing source={art.acorn} size={68} />
          <Text style={ui.label}>우리의 추억 나무에 새로운 열매가 열렸어요.</Text>
        </View>
        <Button title="내 나무 보기" onPress={() => { setReward(false); setTreeMode('mine'); open('tree'); }} />
        <Button title="확인" variant="outline" onPress={() => setReward(false)} />
      </Sheet>}
      {editing && (
        <EntryEditor key={editing.entry?.id ?? editing.kind + editing.mode} kind={editing.kind} entry={editing.entry} today={editing.date} defaults={editing.defaults}
          storedMedia={editing.mode === 'mine' ? journal.media : workspace.snapshot.media}
          remote={remote} close={() => setEditing(undefined)} commit={(record, files) => saveEntry(editing, record, files)}
          erase={() => saveEntry(editing, null)}
          linkedPlan={linkedPlan && { title: linkedPlan.title,
            open: () => edit('plan', linkedPlan, workspace.snapshot.records.some(({ id }) => id === linkedPlan.id) ? 'shared' : 'mine') }} />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded, error] = useFonts({
    Pretendard: require('./assets/fonts/Pretendard-Regular.otf'),
    PretendardBold: require('./assets/fonts/Pretendard-Bold.otf'),
  });
  if (!fontsLoaded && !error) return <ForestSplash />;
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.paper, flex: 1 },
  sky: { backgroundColor: sky },
  grass: { backgroundColor: grassTone },
  settingsIcon: { width: 44, height: 44, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  profileBanner: { alignItems: 'center', gap: 6, padding: 9, borderRadius: 20, backgroundColor: sky },
  portrait: { width: 95, height: 95, borderRadius: 49 },
  forestScroll: { flexGrow: 1 },
  scopeLine: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 8 },
  app: { width: '100%', maxWidth: 640, flex: 1, alignSelf: 'center' },
  header: {
    paddingHorizontal: 16, paddingTop: 7, paddingBottom: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
  },
  brand: { flexDirection: 'row', gap: 9, alignItems: 'center', flex: 1 },
  brandText: { color: colors.ink, fontFamily: fonts.strong, fontSize: 22, letterSpacing: -0.7 },
  body: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 26 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white, borderTopLeftRadius: 21, borderTopRightRadius: 21, paddingHorizontal: 8, paddingVertical: 6, gap: 3 },
  tab: { flex: 1, minHeight: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabActive: { backgroundColor: '#ECECCB' },
  tabLabel: { color: colors.muted, fontFamily: fonts.body, fontSize: 12 },
  tabLabelActive: { color: colors.ink, fontFamily: fonts.strong },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallback: { gap: 12, paddingHorizontal: 20 },
});
