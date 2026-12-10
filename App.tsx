import { randomUUID } from 'expo-crypto';
import { setStringAsync } from 'expo-clipboard';
import { useFonts } from 'expo-font';
import {
  ArrowLeft, CalendarDays, Check, ChevronDown, ChevronRight, CircleUserRound,
  Home, Image as ImageIcon, Pencil, Plus, Search, Settings, X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AvatarDressing, AvatarLooks } from './src/features/avatar/AvatarDressing';
import { StudioAvatar, studioDefault } from './src/features/avatar/avatarStudio';
import { CoupleCalendar } from './src/features/couple-journal/CoupleCalendar';
import { ScheduleEditor } from './src/features/couple-journal/CoupleLists';
import { DraggableWidgetGrid } from './src/features/couple-journal/DraggableWidgetGrid';
import { MemoBoard, MemoCard, MenuOption, type WidgetEditMode } from './src/features/couple-journal/MemoBoard';
import { MoodChoices, PhotoComposer, PhotoDetail, PhotoGallery, PhotoMedia } from './src/features/couple-journal/CouplePhotos';
import { QuickMemoEditor } from './src/features/couple-journal/QuickMemoEditor';
import { JournalSearch } from './src/features/couple-journal/JournalSearch';
import { SymbolColorEditor } from './src/features/couple-journal/SymbolColorEditor';
import {
  bubbleMaxLength, defaultHomeLayout, defaultSymbolColors, makeSchedule, moveMemoToTarget, nextWidgetSize, symbolPalette,
  type CoupleJournal, type MemoNote, type MemoOwner, type PersonIndex, type Schedule, type SearchScope,
} from './src/features/couple-journal/coupleJournal';
import { removeAsset } from './src/services/media/media';
import { weekdayOf } from './src/shared/domain/holidays';
import { dateInput, dateLabel, daysBetween, localDate, upcoming, validDate, type DaylogEntry } from './src/shared/domain/model';
import { reminderSupported, requestReminders, scheduleReminders } from './src/services/reminders/reminders';
import { Button, colors, Field, fonts, IconButton, Notice, Sheet, SwitchRow, touchTarget, ui, useLayout } from './src/shared/ui/ui';
import { useCoupleJournal } from './src/features/couple-journal/useCoupleJournal';

const tabs = [
  ['home', '홈', Home],
  ['calendar', '캘린더', CalendarDays],
  ['photos', '사진', ImageIcon],
  ['profile', '프로필', CircleUserRound],
] as const;
type Tab = typeof tabs[number][0];
type Panel = 'relationship' | 'bubble' | 'profile' | 'wardrobe' | 'memoBoard' | 'memo' | 'colors' | 'settings' | 'help';
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const indexName = (index: PersonIndex) => (index === 0 ? '파트너' : '나');

const homeAvatars = [
  require('./assets/design/pink-home/avatar-male.png'),
  require('./assets/design/pink-home/avatar-female.png'),
];

function CouplePair({ data, small = false }: { data: CoupleJournal; small?: boolean }) {
  const { columns, height, width } = useLayout();
  const scale = Math.min(1.06, width / 412);
  const lowLandscape = columns && height < 500;
  const size = lowLandscape ? 78 : (small ? 91 : 121) * scale;
  return (
    <View style={[styles.pair, small && styles.galleryPair, lowLandscape && styles.pairLandscape]} accessible={false}>
      {([0, 1] as const).map((index) => {
        const look = data.looks[index];
        return (
          <View
            key={index}
            style={{
              width: size,
              height: size * 1.24,
              backgroundColor: data.backgrounds?.[index],
              borderRadius: 14,
              overflow: 'hidden',
            }}
          >
            {!look ? (
              <Image source={homeAvatars[index]} resizeMode="contain" style={styles.homeAvatar} />
            ) : (
              <StudioAvatar look={look} />
            )}
          </View>
        );
      })}
    </View>
  );
}

function RelationshipEditor({
  data,
  today,
  close,
  save,
}: {
  data: CoupleJournal;
  today: string;
  close: () => void;
  save: (value: Pick<CoupleJournal, 'name' | 'firstDay' | 'includeFirstDay' | 'anniversaryReminder'>) => Promise<void>;
}) {
  const [name, setName] = useState(data.name);
  const [firstDay, setDate] = useState(data.firstDay);
  const [includeFirstDay, countFirst] = useState(data.includeFirstDay);
  const [anniversaryReminder, notify] = useState(data.anniversaryReminder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!validDate(firstDay)) {
      setError('처음 만난 날을 YYYY-MM-DD로 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      if (anniversaryReminder && !data.anniversaryReminder && reminderSupported && !(await requestReminders())) {
        setError('기기의 알림 권한을 허용해 주세요.');
        return;
      }
      await save({ name: name.trim(), firstDay, includeFirstDay, anniversaryReminder });
      close();
    } catch {
      setError('디데이 설정을 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="디데이 설정"
      close={close}
      locked={busy}
      dirty={
        name !== data.name ||
        firstDay !== data.firstDay ||
        includeFirstDay !== data.includeFirstDay ||
        anniversaryReminder !== data.anniversaryReminder
      }
      headerLeftIcon={X}
      headerRight={
        <IconButton label="디데이 저장" icon={Check} disabled={busy} color={colors.primary} onPress={() => void submit()} />
      }
      footer={
        <View style={styles.feedback}>
          {!!error && <Notice text={error} error />}
          <Button title="저장" disabled={busy} onPress={() => void submit()} />
        </View>
      }
    >
      <Field label="우리 이름" value={name} onChangeText={setName} maxLength={40} placeholder="예: 현산 ❤️ 기연" />
      <Field
        label="처음 만난 날"
        value={firstDay}
        onChangeText={(value) => {
          setDate(dateInput(value));
          setError('');
        }}
        keyboardType="number-pad"
        maxLength={10}
        placeholder={today}
      />
      <SwitchRow label="사귄 당일을 1일로 계산하기" enabled={includeFirstDay} onChange={countFirst} />
      {reminderSupported && <SwitchRow label="기념일 알림 받기" enabled={anniversaryReminder} onChange={notify} />}
    </Sheet>
  );
}

function BubbleEditor({
  value,
  close,
  save,
}: {
  value: string;
  close: () => void;
  save: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await save(text.trim().slice(0, bubbleMaxLength));
      close();
    } catch {
      setError('한마디를 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="말풍선 한마디"
      close={close}
      locked={busy}
      dirty={text !== value}
      headerLeftIcon={X}
      headerRight={
        <IconButton label="한마디 저장" icon={Check} disabled={busy} color={colors.primary} onPress={() => void submit()} />
      }
      footer={
        <View style={styles.feedback}>
          {!!error && <Notice text={error} error />}
          <Button title="저장" disabled={busy} onPress={() => void submit()} />
        </View>
      }
    >
      <Field
        label={`캐릭터 말풍선 (${text.length}/${bubbleMaxLength}자)`}
        value={text}
        onChangeText={(next) => setText(next.slice(0, bubbleMaxLength))}
        maxLength={bubbleMaxLength}
        placeholder="최대 20자로 오늘의 한마디를 남겨요"
      />
      <Text style={ui.muted}>비워 두고 저장하면 기본 안내 문구가 표시돼요.</Text>
    </Sheet>
  );
}

function NameEditor({ name, close, save }: { name: string; close: () => void; save: (value: string) => Promise<void> }) {
  const [text, setText] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!text.trim()) {
      setError('이름을 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      await save(text.trim());
      close();
    } catch {
      setError('이름을 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="내 프로필"
      close={close}
      locked={busy}
      dirty={text !== name}
      footer={
        <View style={styles.feedback}>
          {!!error && <Notice text={error} error />}
          <Button title="저장" disabled={busy} onPress={() => void submit()} />
        </View>
      }
    >
      <Field label="이름" value={text} onChangeText={setText} maxLength={30} />
    </Sheet>
  );
}

function SupportDraft({ close }: { close: () => void }) {
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  async function copy() {
    try {
      if (!(await setStringAsync(message.trim()))) throw new Error('Clipboard unavailable');
      setFeedback('문의 내용을 복사했어요.');
    } catch {
      setFeedback('문의 내용을 복사할 수 없어요.');
    }
  }

  return (
    <Sheet title="문의하기" close={close} dirty={!!message.trim()}>
      <Notice text="문의 내용을 작성해 복사할 수 있어요." />
      <Field
        label="문의 내용"
        multiline
        value={message}
        onChangeText={(value) => {
          setMessage(value);
          setFeedback('');
        }}
      />
      {!!feedback && <Notice text={feedback} />}
      <Button title="문의 내용 복사" onPress={() => void copy()} disabled={!message.trim()} />
    </Sheet>
  );
}

function AppContent() {
  const { columns, height, width } = useLayout();
  const insets = useSafeAreaInsets();
  const lowLandscape = columns && height < 500;
  const { data, loading, failed, load, update } = useCoupleJournal();
  const [today, setToday] = useState(localDate);
  const [tab, setTab] = useState<Tab>('home');
  const [panel, setPanel] = useState<Panel>();
  const [schedule, setSchedule] = useState<Schedule>();
  const [viewing, setViewing] = useState<{ id: string; index: number; reply?: boolean }>();
  const [composing, setComposing] = useState<{ entry?: DaylogEntry }>();
  const [problem, setProblem] = useState('');
  const [sortMenu, setSortMenu] = useState(false);
  const [homeMenu, setHomeMenu] = useState(false);
  const [homeEditMode, setHomeEditMode] = useState<WidgetEditMode>(null);
  const [homeDragging, setHomeDragging] = useState(false);
  const [randomOrder, setRandomOrder] = useState<string[]>();
  const [searchScope, setSearchScope] = useState<SearchScope>();
  const [calendarFocus, setCalendarFocus] = useState<{ date: string; revision: number }>();
  const [photoScope, setPhotoScope] = useState<'mine' | 'partner' | 'together'>('together');
  const [memoScope, setMemoScope] = useState<'mine' | 'together'>('together');
  const [memoDraft, setMemoDraft] = useState<MemoNote>();
  const [memoCreateOwner, setMemoCreateOwner] = useState<MemoOwner>(2);
  const [memoFromBoard, setMemoFromBoard] = useState(false);

  useEffect(() => {
    const tick = () => setToday(localDate());
    const timer = setInterval(tick, 30_000);
    const state = AppState.addEventListener('change', (value) => {
      if (value === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      state.remove();
    };
  }, []);

  useEffect(() => {
    if (loading || failed) return;
    const events = data.anniversaryReminder ? upcoming(data.firstDay, today) : [];
    const plans = data.schedules
      .filter((item) => item.reminder && item.date >= today)
      .map((item) => ({ id: item.id, title: item.title, date: item.date, time: item.allDay ? '09:00' : item.start }));
    void scheduleReminders({ events, plans, dailyDiary: false }).catch(() => setProblem('알림을 설정할 수 없어요.'));
  }, [data.schedules, data.firstDay, data.anniversaryReminder, today, loading, failed]);

  const elapsed = data.firstDay ? daysBetween(data.firstDay, today) : 0;
  const records = [...data.records].sort((a, b) => b.date.localeCompare(a.date));
  const feedRanks = new Map(randomOrder?.map((id, index) => [id, index]));
  const feed = randomOrder
    ? [...records].sort((a, b) => (feedRanks.get(a.id) ?? randomOrder.length) - (feedRanks.get(b.id) ?? randomOrder.length))
    : records;
  const partner: PersonIndex = data.active === 0 ? 1 : 0;
  const currentName = data.names[data.active] || indexName(data.active);
  const profileLook = data.looks[data.active];
  const partnerLook = data.looks[partner];
  const symbolColors = data.symbolColors ?? defaultSymbolColors;
  const homeLayout = data.homeLayout ?? defaultHomeLayout;
  const activeBubble = data.bubbles?.[data.active]?.trim() || '글자수는 최대 20자가 좋을 것 같아요!';

  const pinnedMemos = [...data.memos]
    .filter((memo) => memo.pinned && (memo.owner === 2 || memo.owner === data.active))
    .sort((a, b) => a.order - b.order);
  const twoWidgetCols = pinnedMemos.length > 0 && width >= 330;
  const leftWidgets = twoWidgetCols ? pinnedMemos.filter((_, idx) => idx % 2 === 1) : [];
  const rightWidgets = twoWidgetCols ? pinnedMemos.filter((_, idx) => idx % 2 === 0) : pinnedMemos;

  const photoRecords =
    photoScope === 'together'
      ? records
      : records.filter((record) => (data.authors[record.id] ?? 0) === (photoScope === 'mine' ? data.active : partner));

  const relativeOwner = (owner: Schedule['owner']): Schedule['owner'] =>
    owner === 2 || data.active === 0 ? owner : owner === 0 ? 1 : 0;

  function openMemoEditor(memo?: MemoNote, fromBoard = false, owner: MemoOwner = 2) {
    setMemoDraft(memo);
    setMemoCreateOwner(owner);
    setMemoFromBoard(fromBoard);
    setPanel('memo');
  }

  function openAuthorGallery(authorIndex: PersonIndex) {
    setPhotoScope(authorIndex === data.active ? 'mine' : 'partner');
    setTab('photos');
  }

  function sortFeed(shuffle: boolean) {
    setSortMenu(false);
    if (!shuffle) {
      setRandomOrder(undefined);
      return;
    }
    const order = records.map(({ id }) => id);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [order[index], order[other]] = [order[other], order[index]];
    }
    setRandomOrder(order);
  }

  function toggleMemoItem(memoId: string, itemId: string) {
    void update((old) => ({
      ...old,
      memos: old.memos.map((memo) =>
        memo.id === memoId
          ? { ...memo, items: memo.items.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item)) }
          : memo,
      ),
    })).catch(() => setProblem('체크 상태를 저장할 수 없어요.'));
  }

  function toggleMemoCollapse(memoId: string) {
    void update((old) => ({
      ...old,
      memos: old.memos.map((memo) => (memo.id === memoId ? { ...memo, collapsed: !memo.collapsed } : memo)),
    })).catch(() => setProblem('메모 상태를 저장할 수 없어요.'));
  }

  function cycleMemoSize(memoId: string) {
    void update((old) => ({
      ...old,
      memos: old.memos.map((memo) => (memo.id === memoId ? { ...memo, size: nextWidgetSize(memo.size) } : memo)),
    })).catch(() => setProblem('위젯 크기를 저장할 수 없어요.'));
  }

  function toggleMemoPin(memoId: string) {
    void update((old) => ({
      ...old,
      memos: old.memos.map((memo) => (memo.id === memoId ? { ...memo, pinned: !memo.pinned } : memo)),
    })).catch(() => setProblem('즐겨찾기를 저장할 수 없어요.'));
  }

  function dropReorderMemo(draggedId: string, targetId: string, filter?: (memo: MemoNote) => boolean) {
    void update((old) => ({
      ...old,
      memos: moveMemoToTarget(old.memos, draggedId, targetId, filter),
    })).catch(() => setProblem('위젯 순서를 저장할 수 없어요.'));
  }

  async function saveMemo(memo: MemoNote, files: Record<string, string>) {
    const existing = data.memos.find((item) => item.id === memo.id);
    const unused = existing?.images.filter((id) => !memo.images.includes(id)) ?? [];
    await update((old) => {
      const media = { ...old.media, ...files };
      unused.forEach((id) => delete media[id]);
      const exists = old.memos.some((item) => item.id === memo.id);
      const nextMemos = exists
        ? old.memos.map((item) => (item.id === memo.id ? memo : item))
        : [{ ...memo, order: old.memos.length }, ...old.memos].map((item, idx) => ({ ...item, order: idx }));
      return { ...old, memos: nextMemos, media };
    });
    await Promise.allSettled(unused.map((id) => removeAsset(id, data.media[id])));
  }

  async function deleteMemo(memoId: string) {
    const existing = data.memos.find((item) => item.id === memoId);
    await update((old) => {
      const media = { ...old.media };
      existing?.images.forEach((id) => delete media[id]);
      return { ...old, memos: old.memos.filter((item) => item.id !== memoId), media };
    });
    if (existing?.images.length) {
      await Promise.allSettled(existing.images.map((id) => removeAsset(id, data.media[id])));
    }
  }

  function saveComment(entryId: string, note: string, id?: string) {
    return update((old) => {
      const thread = old.comments[entryId] ?? [];
      if (id && !thread.some((comment) => comment.id === id && comment.author === old.active)) {
        throw new Error('이 코멘트를 편집할 수 없어요.');
      }
      const comments = id
        ? thread.map((comment) => (comment.id === id ? { ...comment, note } : comment))
        : [...thread, { id: randomUUID(), note, author: old.active }];
      return { ...old, comments: { ...old.comments, [entryId]: comments } };
    });
  }

  function deleteComment(entryId: string, id: string) {
    return update((old) => {
      const thread = old.comments[entryId] ?? [];
      return {
        ...old,
        comments: {
          ...old.comments,
          [entryId]: thread.filter((comment) => !(comment.id === id && comment.author === old.active)),
        },
      };
    });
  }

  async function savePhoto(entry: DaylogEntry, files: Record<string, string>) {
    const original = data.records.find(({ id }) => id === entry.id);
    const unused = original?.media.filter((id) => !entry.media.includes(id)) ?? [];
    await update((old) => {
      const authors = { ...old.authors };
      authors[entry.id] ??= old.active;
      const media = { ...old.media, ...files };
      unused.forEach((id) => delete media[id]);
      return { ...old, records: [entry, ...old.records.filter(({ id }) => id !== entry.id)], media, authors };
    });
    await Promise.allSettled(unused.map((id) => removeAsset(id, data.media[id])));
  }

  async function erasePhoto(entry: DaylogEntry) {
    await update((old) => {
      const media = { ...old.media };
      const comments = { ...old.comments };
      const authors = { ...old.authors };
      entry.media.forEach((id) => delete media[id]);
      delete comments[entry.id];
      delete authors[entry.id];
      return { ...old, records: old.records.filter(({ id }) => id !== entry.id), media, comments, authors };
    });
    await Promise.allSettled(entry.media.map((id) => removeAsset(id, data.media[id])));
    setViewing(undefined);
  }

  const renderHomeWidget = (memo: MemoNote) => (
    <MemoCard
      key={memo.id}
      memo={memo}
      context="home"
      editMode={homeEditMode}
      onOpen={() => openMemoEditor(memo, false, memo.owner)}
      onOpenBoard={() => setPanel('memoBoard')}
      onToggleItem={(itemId) => toggleMemoItem(memo.id, itemId)}
      onCycleSize={() => cycleMemoSize(memo.id)}
      onDelete={() => toggleMemoPin(memo.id)}
    />
  );

  const quickMemoButton = (
    <Pressable
      accessibilityRole="button"
      onPress={() => openMemoEditor(undefined, false, 2)}
      style={({ pressed }) => [styles.memoButton, pressed && ui.pressed]}
    >
      <Pencil size={15} color={colors.ink} />
      <Text numberOfLines={1} ellipsizeMode="tail" style={styles.memoButtonText}>
        빠른 메모
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.safe, tab === 'home' && styles.homeSafe]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.app}>
        <View
          pointerEvents="none"
          style={[styles.gradient, { height: Math.max(touchTarget, (tab === 'home' ? 161 : 95) - insets.top) }]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="daylogHeader" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={tab === 'home' ? colors.hero : colors.header} />
                <Stop offset="100%" stopColor={colors.white} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#daylogHeader)" />
          </Svg>
        </View>

        <View style={[styles.top, tab === 'home' ? styles.homeTop : height >= 700 ? styles.roomyTop : styles.compactTop]}>
          {tab === 'home' ? (
            <IconButton
              label="홈 설정"
              icon={Settings}
              onPress={() => {
                setHomeMenu((prev) => !prev);
                setSortMenu(false);
              }}
            />
          ) : (
            <>
              <IconButton label="홈으로 돌아가기" icon={ArrowLeft} onPress={() => setTab('home')} />
              <Text accessibilityRole="header" numberOfLines={1} ellipsizeMode="tail" style={[ui.label, ui.grow]}>
                {tab === 'photos' ? ({ mine: '나', partner: '파트너', together: '함께' })[photoScope] : ''}
              </Text>
              {(tab === 'calendar' || tab === 'photos') && (
                <IconButton
                  label={tab === 'calendar' ? '일정 검색' : '데이로그 검색'}
                  icon={Search}
                  onPress={() => setSearchScope(tab)}
                />
              )}
              {tab !== 'photos' && <IconButton label="설정" icon={Settings} onPress={() => setPanel('settings')} />}
            </>
          )}
        </View>

        {!!problem && (
          <Pressable accessibilityRole="button" accessibilityLabel="오류 메시지 닫기" onPress={() => setProblem('')}>
            <Notice text={problem} error />
          </Pressable>
        )}

        <View style={styles.body}>
          {homeMenu && tab === 'home' && (
            <>
              <Pressable
                accessible={false}
                onPress={() => setHomeMenu(false)}
                style={styles.popoverBackdrop}
              />
              <View style={styles.homePopoverOverlay}>
                <View style={styles.homePopover}>
                  <Text style={styles.popoverTitle}>정렬</Text>
                  <MenuOption
                    title="순서 변경"
                    detail="메모 위젯의 순서를 변경해요."
                    active={homeEditMode === 'reorder'}
                    onPress={() => {
                      setHomeMenu(false);
                      setHomeEditMode((prev) => (prev === 'reorder' ? null : 'reorder'));
                    }}
                  />
                  <MenuOption
                    title="크기 변경"
                    detail="위젯 크기를 원하는 대로 조절해요."
                    active={homeEditMode === 'resize'}
                    onPress={() => {
                      setHomeMenu(false);
                      setHomeEditMode((prev) => (prev === 'resize' ? null : 'resize'));
                    }}
                  />
                  <MenuOption
                    title="위젯 삭제"
                    detail="선택한 위젯을 삭제해요."
                    active={homeEditMode === 'delete'}
                    onPress={() => {
                      setHomeMenu(false);
                      setHomeEditMode((prev) => (prev === 'delete' ? null : 'delete'));
                    }}
                  />
                  <MenuOption
                    title={homeLayout.showFeed ? '데이로그 숨기기' : '데이로그 표시하기'}
                    detail="홈 화면에서 데이로그를 숨겨요."
                    active={!homeLayout.showFeed}
                    onPress={() => {
                      setHomeMenu(false);
                      void update((old) => ({
                        ...old,
                        homeLayout: { showFeed: !old.homeLayout.showFeed },
                      })).catch(() => setProblem('홈 설정을 저장할 수 없어요.'));
                    }}
                  />
                  <View style={styles.popoverDivider} />
                  <MenuOption
                    title="메모 전체 보기"
                    detail="모든 메모와 체크리스트를 관리해요."
                    onPress={() => {
                      setHomeMenu(false);
                      setPanel('memoBoard');
                    }}
                  />
                  <MenuOption
                    title="디데이 설정"
                    detail="우리 이름과 처음 만난 날을 변경해요."
                    onPress={() => {
                      setHomeMenu(false);
                      setPanel('relationship');
                    }}
                  />
                </View>
              </View>
            </>
          )}
          {loading ? (
            <ActivityIndicator color={colors.primary} style={styles.loading} />
          ) : failed ? (
            <View style={styles.page}>
              <Notice text="저장한 기록을 불러올 수 없어요." error />
              <Button title="다시 불러오기" onPress={() => void load()} />
            </View>
          ) : tab === 'home' ? (
            <ScrollView scrollEnabled={!homeDragging} contentContainerStyle={styles.home}>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="함께한 날 편집"
                onPress={() => setPanel('relationship')}
                style={({ pressed }) => [styles.dday, lowLandscape && styles.ddayLandscape, pressed && ui.pressed]}
              >
                <Text numberOfLines={1} ellipsizeMode="tail" style={styles.coupleName}>
                  {data.name || '우리의 디데이'}
                </Text>
                <Text style={[styles.count, lowLandscape && styles.countLandscape]}>
                  {data.firstDay ? (
                    elapsed >= 0 ? (
                      <>
                        <Text style={styles.numeral}>{elapsed + Number(data.includeFirstDay)}</Text>일째
                      </>
                    ) : (
                      `D−${Math.abs(elapsed)}`
                    )
                  ) : (
                    '만난 날 정하기'
                  )}
                </Text>
                {!!data.firstDay && <Text style={styles.firstDay}>{data.firstDay.replaceAll('-', '.')}</Text>}
              </Pressable>

              <View style={[styles.page, columns && styles.homeColumns]}>
                <View style={columns ? ui.grow : undefined}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="말풍선 한마디 편집"
                    onPress={() => setPanel('bubble')}
                    style={({ pressed }) => [styles.homeQuote, pressed && ui.pressed]}
                  >
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.quoteText}>
                      {activeBubble}
                    </Text>
                    <View
                      pointerEvents="none"
                      style={[styles.quoteTail, data.active === 0 ? styles.quoteTailLeft : styles.quoteTailRight]}
                    />
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="아바타 꾸미기"
                    onPress={() => setPanel('wardrobe')}
                    style={({ pressed }) => pressed && ui.dim}
                  >
                    <CouplePair data={data} />
                  </Pressable>

                  {homeEditMode && (
                    <View style={styles.homeEditBanner}>
                      <Text style={[ui.label, ui.grow]}>
                        {homeEditMode === 'reorder'
                          ? '위젯을 끌어 원하는 위치에 놓으세요'
                          : homeEditMode === 'resize'
                            ? '위젯 크기를 조절하고 있어요'
                            : '홈에서 숨길 위젯을 선택하세요'}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setHomeEditMode(null)}
                        style={styles.donePill}
                      >
                        <Text style={styles.donePillText}>완료</Text>
                      </Pressable>
                    </View>
                  )}

                  {homeEditMode === 'reorder' && pinnedMemos.length > 0 ? (
                    <View style={styles.widgetSingle}>
                      {quickMemoButton}
                      <DraggableWidgetGrid
                        items={pinnedMemos}
                        twoColumns={twoWidgetCols}
                        renderCard={(memo) => renderHomeWidget(memo)}
                        onDrop={(draggedId, targetId) =>
                          dropReorderMemo(draggedId, targetId, (m) => m.pinned && (m.owner === 2 || m.owner === data.active))
                        }
                        onDragStateChange={setHomeDragging}
                      />
                    </View>
                  ) : twoWidgetCols ? (
                    <View style={styles.widgetGrid}>
                      <View style={styles.widgetCol}>
                        {quickMemoButton}
                        {leftWidgets.map(renderHomeWidget)}
                      </View>
                      <View style={styles.widgetCol}>{rightWidgets.map(renderHomeWidget)}</View>
                    </View>
                  ) : (
                    <View style={styles.widgetSingle}>
                      {quickMemoButton}
                      {pinnedMemos.map(renderHomeWidget)}
                    </View>
                  )}

                  {!pinnedMemos.length && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setPanel('memoBoard')}
                      style={({ pressed }) => [styles.openBoardLink, pressed && ui.pressed]}
                    >
                      <Text style={styles.openBoardLinkText}>메모 · 체크리스트 전체 보기</Text>
                      <ChevronRight size={15} color={colors.muted} />
                    </Pressable>
                  )}
                </View>

                {homeLayout.showFeed && (
                  <View style={[styles.feed, columns && styles.feedColumn]}>
                    {!!feed.length && (
                      <View style={styles.link}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="데이로그 정렬"
                          accessibilityState={{ expanded: sortMenu }}
                          onPress={() => {
                            setSortMenu((prev) => !prev);
                            setHomeMenu(false);
                          }}
                          style={styles.sortButton}
                        >
                          <View style={styles.sortIcon}>
                            <ChevronDown size={14} color={colors.active} />
                          </View>
                          <Text style={styles.sortLabel}>{randomOrder ? '랜덤순' : '최신순'}</Text>
                        </Pressable>
                        <View style={ui.grow} />
                        <IconButton label="기록 추가" icon={Plus} onPress={() => setComposing({})} />
                      </View>
                    )}

                    {sortMenu && !!feed.length && (
                      <View style={styles.sortMenu}>
                        <Text style={styles.popoverTitle}>정렬</Text>
                        <MenuOption
                          title="최신순"
                          detail="최근 로그부터"
                          active={!randomOrder}
                          onPress={() => sortFeed(false)}
                        />
                        <MenuOption
                          title="랜덤순"
                          detail="추억이 무작위로 섞여요"
                          active={!!randomOrder}
                          onPress={() => sortFeed(true)}
                        />
                      </View>
                    )}

                    {feed.map((recent, index) => {
                      const authorIndex = data.authors[recent.id] ?? 0;
                      const authorName = data.names[authorIndex] || indexName(authorIndex);
                      const tone = symbolPalette[symbolColors[authorIndex]] ?? symbolPalette[0];
                      return (
                        <View key={recent.id} testID="home-daylog" style={styles.recent}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${authorName} 데이로그 보기`}
                            onPress={() => openAuthorGallery(authorIndex)}
                            style={({ pressed }) => [styles.author, pressed && ui.dim]}
                          >
                            <View style={styles.authorLine}>
                              <View style={[styles.authorDot, { backgroundColor: tone.fill, borderColor: tone.ink }]} />
                              <Text numberOfLines={1} ellipsizeMode="tail" style={styles.authorLabel}>
                                {authorName}
                              </Text>
                            </View>
                            <Text style={styles.recordDate}>
                              {dateLabel(recent.date)}({weekdays[weekdayOf(recent.date)]})
                            </Text>
                          </Pressable>

                          {!!recent.media.length && (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`${recent.title} 사진 보기`}
                              onPress={() => setViewing({ id: recent.id, index: 0 })}
                              style={({ pressed }) => [!columns && styles.cover, pressed && ui.dim]}
                            >
                              <PhotoMedia id={recent.media[0]} mime={data.media[recent.media[0]]} portrait />
                              {recent.media.length > 1 && (
                                <View pointerEvents="none" style={styles.photoArrow}>
                                  <ChevronRight size={15} color={colors.ink} />
                                </View>
                              )}
                            </Pressable>
                          )}

                          <View style={styles.excerpt}>
                            <MoodChoices
                              compact
                              value={recent.mood}
                              onChange={(mood) => {
                                void update((old) => ({
                                  ...old,
                                  records: old.records.map((record) =>
                                    record.id === recent.id ? { ...record, mood, version: record.version + 1 } : record,
                                  ),
                                })).catch(() => setProblem('기분을 저장할 수 없어요.'));
                              }}
                            />
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={recent.title}
                              onPress={() => setViewing({ id: recent.id, index: 0 })}
                              style={({ pressed }) => pressed && ui.pressed}
                            >
                              <Text numberOfLines={1} ellipsizeMode="tail" style={ui.label}>
                                {recent.title}
                              </Text>
                              {!!recent.note && recent.note !== recent.title && (
                                <Text numberOfLines={2} ellipsizeMode="tail" style={ui.muted}>
                                  {recent.note}
                                </Text>
                              )}
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={index === 0 ? '코멘트 남기기' : `${recent.title} 코멘트 남기기`}
                              onPress={() => setViewing({ id: recent.id, index: 0, reply: true })}
                              style={({ pressed }) => [styles.commentTarget, pressed && ui.dim]}
                            >
                              <View style={styles.commentLink}>
                                <Text style={styles.commentLabel}>ㄴ 코멘트 남기기</Text>
                              </View>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}

                    {!feed.length && (
                      <View style={styles.empty}>
                        <Text style={styles.emptyHint}>오늘 함께한 순간을 사진으로 남겨요</Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setComposing({})}
                          style={({ pressed }) => [styles.firstRecordTarget, pressed && ui.dim]}
                        >
                          <Text style={styles.firstRecord}>첫 데이로그 남기기</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                )}
              </View>
            </ScrollView>
          ) : tab === 'calendar' ? (
            <CoupleCalendar
              key={calendarFocus?.revision ?? 0}
              today={today}
              initialDate={calendarFocus?.date}
              schedules={data.schedules}
              palette={symbolColors}
              edit={setSchedule}
              add={(date) => setSchedule(makeSchedule(date))}
            />
          ) : tab === 'photos' ? (
            <PhotoGallery
              records={photoRecords}
              media={data.media}
              pair={<CouplePair data={data} small />}
              scope={photoScope}
              setScope={setPhotoScope}
              dress={() => setPanel('wardrobe')}
              open={(entry, index) => setViewing({ id: entry.id, index })}
              add={() => setComposing({})}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.page}>
              <View style={styles.profileHead}>
                <View
                  style={[
                    styles.profileAvatar,
                    {
                      backgroundColor: symbolPalette[symbolColors[data.active]].fill,
                      borderColor: symbolPalette[symbolColors[data.active]].ink,
                    },
                  ]}
                />
                <Text accessibilityRole="header" numberOfLines={1} ellipsizeMode="tail" style={styles.profileName}>
                  {currentName}
                </Text>
                <IconButton label="프로필 이름 편집" icon={Pencil} onPress={() => setPanel('profile')} />
              </View>
              <View style={styles.profileList}>
                <ProfileRow title="아바타 꾸미기" open={() => setPanel('wardrobe')} />
                <ProfileRow
                  title="파트너 데이로그"
                  open={() => {
                    setPhotoScope('partner');
                    setTab('photos');
                  }}
                />
                <ProfileRow title="상징 색상 변경" open={() => setPanel('colors')} />
                <ProfileRow title="문의하기" last open={() => setPanel('help')} />
              </View>
            </ScrollView>
          )}
        </View>

        <View style={styles.tabs}>
          {tabs.map(([value, title, Icon]) => {
            const active = value === tab;
            return (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityLabel={title}
                accessibilityState={{ selected: active }}
                aria-selected={active}
                onPress={() => {
                  setTab(value);
                  setSortMenu(false);
                  setHomeMenu(false);
                }}
                style={({ pressed }) => [
                  styles.tab,
                  height >= 700 && styles.tallTab,
                  active ? styles.tabActive : styles.tabInactive,
                  pressed && ui.pressed,
                ]}
              >
                <Icon size={height >= 700 ? 32 : 24} color={active ? colors.active : colors.inactive} strokeWidth={2.1} />
              </Pressable>
            );
          })}
        </View>
      </View>

      {panel === 'relationship' && (
        <RelationshipEditor
          data={data}
          today={today}
          close={() => setPanel(undefined)}
          save={(next) => update((old) => ({ ...old, ...next }))}
        />
      )}

      {panel === 'bubble' && (
        <BubbleEditor
          value={data.bubbles?.[data.active] ?? ''}
          close={() => setPanel(undefined)}
          save={(text) =>
            update((old) => {
              const bubbles: [string, string] = [...(old.bubbles ?? ['', ''])];
              bubbles[old.active] = text;
              return { ...old, bubbles };
            })
          }
        />
      )}

      {panel === 'settings' && (
        <Sheet title="설정" close={() => setPanel(undefined)}>
          <ProfileRow title="디데이 설정" open={() => setPanel('relationship')} />
          <ProfileRow title="상징 색상 변경" open={() => setPanel('colors')} />
          <ProfileRow
            title={data.active === 1 ? '파트너 프로필로 전환' : '내 프로필로 전환'}
            last
            open={() => {
              void update((old) => ({ ...old, active: old.active === 0 ? 1 : 0 }))
                .then(() => setPanel(undefined))
                .catch(() => setProblem('프로필을 전환할 수 없어요.'));
            }}
          />
        </Sheet>
      )}

      {panel === 'help' && <SupportDraft close={() => setPanel(undefined)} />}

      {panel === 'colors' && (
        <SymbolColorEditor
          value={symbolColors}
          active={data.active}
          close={() => setPanel(undefined)}
          save={(nextColors) => update((old) => ({ ...old, symbolColors: nextColors }))}
        />
      )}

      {panel === 'profile' && (
        <NameEditor
          name={data.names[data.active]}
          close={() => setPanel(undefined)}
          save={(name) =>
            update((old) => {
              const names: [string, string] = [...old.names];
              names[old.active] = name;
              return { ...old, names };
            })
          }
        />
      )}

      {panel === 'memoBoard' && (
        <MemoBoard
          memos={data.memos}
          active={data.active}
          symbolColors={symbolColors}
          scope={memoScope}
          setScope={setMemoScope}
          onOpenMemo={(memo) => openMemoEditor(memo, true, memo.owner)}
          onCreateMemo={(owner) => openMemoEditor(undefined, true, owner)}
          onToggleItem={toggleMemoItem}
          onToggleCollapse={toggleMemoCollapse}
          onDropReorder={(draggedId, targetId, ownerFilter) =>
            dropReorderMemo(draggedId, targetId, (m) => m.owner === ownerFilter)
          }
          onCycleSize={cycleMemoSize}
          onTogglePin={toggleMemoPin}
          onDeleteMemo={(memoId) => void deleteMemo(memoId).catch(() => setProblem('메모를 삭제할 수 없어요.'))}
          close={() => setPanel(undefined)}
        />
      )}

      {panel === 'memo' && (
        <QuickMemoEditor
          memo={memoDraft}
          active={data.active}
          defaultOwner={memoCreateOwner}
          media={data.media}
          close={() => setPanel(memoFromBoard ? 'memoBoard' : undefined)}
          save={saveMemo}
          erase={deleteMemo}
        />
      )}

      {schedule && (
        <ScheduleEditor
          item={{ ...schedule, owner: relativeOwner(schedule.owner) }}
          palette={[symbolColors[data.active], symbolColors[partner], symbolColors[2]]}
          close={() => setSchedule(undefined)}
          save={async (item) => {
            if (item.reminder && reminderSupported && !(await requestReminders())) {
              throw new Error('기기의 알림 권한을 허용해 주세요.');
            }
            await update((old) => ({
              ...old,
              schedules: [...old.schedules.filter(({ id }) => id !== item.id), { ...item, owner: relativeOwner(item.owner) }],
            }));
          }}
          erase={(id) => update((old) => ({ ...old, schedules: old.schedules.filter((item) => item.id !== id) }))}
        />
      )}

      {panel === 'wardrobe' && (
        <AvatarLooks.Provider value={profileLook ? { current: profileLook } : undefined}>
          <AvatarDressing
            userId="current"
            name={currentName}
            avatar={data.active}
            background={data.backgrounds?.[data.active]}
            companion={partnerLook ?? studioDefault(partner)}
            close={() => setPanel(undefined)}
            save={(_, look, background) =>
              update((old) => ({
                ...old,
                looks: { ...old.looks, [data.active]: look },
                backgrounds: { ...old.backgrounds, [data.active]: background },
              }))
            }
          />
        </AvatarLooks.Provider>
      )}

      {searchScope && (
        <JournalSearch
          scope={searchScope}
          history={data.searchHistory?.[searchScope] ?? []}
          saveHistory={(terms) => {
            void update((old) => ({ ...old, searchHistory: { ...old.searchHistory, [searchScope]: terms } })).catch(() =>
              setProblem('검색 기록을 저장할 수 없어요.'),
            );
          }}
          close={() => setSearchScope(undefined)}
          items={
            searchScope === 'calendar'
              ? [...data.schedules]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((item) => ({
                    ...item,
                    category: relativeOwner(item.owner),
                    color: symbolColors[item.owner],
                    open: () => {
                      setSearchScope(undefined);
                      setCalendarFocus((previous) => ({ date: item.date, revision: (previous?.revision ?? 0) + 1 }));
                    },
                  }))
              : records.map((entry) => {
                  const author = data.authors[entry.id] ?? 0;
                  return {
                    ...entry,
                    category: relativeOwner(author),
                    color: symbolColors[author],
                    open: () => {
                      setSearchScope(undefined);
                      setViewing({ id: entry.id, index: 0 });
                    },
                  };
                })
          }
        />
      )}

      {viewing && !composing && records.some((r) => r.id === viewing.id) && (
        <PhotoDetail
          key={viewing.id}
          entries={tab === 'photos' ? photoRecords : feed}
          initialId={viewing.id}
          initialIndex={viewing.index}
          media={data.media}
          authors={data.authors}
          symbolColors={symbolColors}
          commentsMap={data.comments}
          names={data.names}
          active={data.active}
          startReply={viewing.reply}
          close={() => setViewing(undefined)}
          edit={(entry, index) => {
            setViewing({ id: entry.id, index });
            setComposing({ entry });
          }}
          saveComment={saveComment}
          deleteComment={deleteComment}
        />
      )}

      {composing && (
        <PhotoComposer
          entry={composing.entry}
          today={today}
          media={data.media}
          close={() => setComposing(undefined)}
          save={savePhoto}
          erase={() => (composing.entry ? erasePhoto(composing.entry) : Promise.resolve())}
        />
      )}
    </SafeAreaView>
  );
}

function ProfileRow({ title, open, last = false }: { title: string; open: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [styles.profileRow, last && styles.profileRowLast, pressed && ui.pressed]}
    >
      <Text numberOfLines={1} ellipsizeMode="tail" style={[ui.label, ui.grow]}>
        {title}
      </Text>
      <ChevronRight size={16} color={colors.muted} />
    </Pressable>
  );
}

export default function App() {
  const [ready, error] = useFonts({
    Pretendard: require('./assets/fonts/Pretendard-Regular.otf'),
    PretendardBold: require('./assets/fonts/Pretendard-Bold.otf'),
    PlexMono: require('./assets/fonts/IBMPlexMono-SemiBold.otf'),
  });
  if (!ready && !error) return <ActivityIndicator color={colors.primary} style={styles.loading} />;
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.header },
  homeSafe: { backgroundColor: colors.hero },
  app: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', backgroundColor: colors.white },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0 },
  top: { minHeight: touchTarget, paddingHorizontal: 14, alignItems: 'center', flexDirection: 'row' },
  homeTop: { justifyContent: 'flex-end', alignItems: 'center', paddingEnd: 8 },
  roomyTop: { paddingVertical: 12 },
  compactTop: { paddingVertical: 6 },
  body: { flex: 1, minHeight: 0 },
  loading: { flex: 1, backgroundColor: colors.header, justifyContent: 'center' },
  home: { flexGrow: 1, paddingBottom: 24 },
  page: { paddingHorizontal: 20, paddingBottom: 20 },
  popoverBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 15 },
  homePopoverOverlay: { position: 'absolute', top: 0, right: 16, left: 16, alignItems: 'flex-end', zIndex: 20 },
  homePopover: {
    width: '100%',
    maxWidth: 280,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 2,
    boxShadow: '0px 6px 18px rgba(80, 54, 64, 0.14)',
  },
  popoverTitle: {
    fontFamily: fonts.strong,
    fontSize: 12,
    color: colors.muted,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  popoverDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: 4,
  },
  dday: { paddingHorizontal: 28, paddingTop: 4, paddingBottom: 22, gap: 2 },
  ddayLandscape: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingVertical: 8 },
  coupleName: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 21, letterSpacing: -0.2, color: colors.ink },
  count: { color: colors.primary, fontFamily: fonts.strong, fontSize: 34, lineHeight: 42, letterSpacing: -0.4 },
  countLandscape: { fontSize: 28, lineHeight: 36 },
  numeral: { fontFamily: fonts.number, letterSpacing: 0 },
  firstDay: { fontFamily: fonts.number, fontSize: 13, color: '#333333', letterSpacing: 0.8, marginTop: 2 },
  homeColumns: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  pair: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  pairLandscape: { paddingVertical: 4 },
  homeAvatar: { width: '100%', height: '100%' },
  galleryPair: { paddingTop: 22, paddingBottom: 20 },
  homeQuote: {
    alignSelf: 'center',
    justifyContent: 'center',
    width: 254,
    maxWidth: '100%',
    minHeight: 41,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.ink,
    marginTop: 6,
  },
  quoteText: { fontFamily: fonts.strong, fontSize: 13, lineHeight: 18, letterSpacing: -0.2, color: colors.ink, textAlign: 'center' },
  quoteTail: {
    position: 'absolute',
    bottom: -6,
    width: 10,
    height: 10,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    transform: [{ rotate: '45deg' }],
  },
  quoteTailLeft: { left: 46 },
  quoteTailRight: { right: 46 },
  homeEditBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.softPink,
    marginBottom: 10,
  },
  donePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  donePillText: {
    fontFamily: fonts.strong,
    fontSize: 12,
    color: colors.white,
  },
  widgetGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 6,
  },
  widgetCol: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  widgetSingle: {
    gap: 10,
    marginTop: 6,
  },
  memoButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.white,
    boxShadow: '0px 1px 3px rgba(80, 54, 64, 0.08)',
  },
  memoButtonText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    letterSpacing: -0.2,
    color: '#3A3939',
  },
  openBoardLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: touchTarget,
    marginTop: 4,
    borderRadius: 12,
  },
  openBoardLinkText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.muted,
  },
  feed: { borderTopWidth: 1, borderColor: colors.line, marginTop: 22, paddingTop: 6 },
  feedColumn: { flex: 1, minWidth: 0, marginTop: 4, borderTopWidth: 0, paddingTop: 0 },
  link: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget, gap: 10 },
  sortButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: touchTarget, paddingHorizontal: 4 },
  sortIcon: { borderRadius: 12, backgroundColor: colors.tabs, padding: 4 },
  sortLabel: { fontFamily: fonts.strong, fontSize: 14, color: colors.active, letterSpacing: -0.2 },
  sortMenu: {
    alignSelf: 'flex-start',
    minWidth: 220,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 8,
    boxShadow: '0px 4px 14px rgba(80, 54, 64, 0.12)',
  },
  author: { gap: 2, paddingHorizontal: 2, paddingVertical: 8 },
  authorLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, flexShrink: 0 },
  authorLabel: { ...ui.label, flexShrink: 1 },
  recent: { gap: 6, paddingBottom: 18 },
  cover: { marginHorizontal: -20 },
  photoArrow: {
    position: 'absolute',
    right: 8,
    top: '46%',
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#FFFFFFCC',
  },
  excerpt: { gap: 4 },
  recordDate: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, marginTop: 2 },
  commentTarget: { minHeight: 38, justifyContent: 'center', alignSelf: 'flex-start' },
  commentLink: { alignItems: 'center', backgroundColor: colors.header, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  commentLabel: { fontFamily: fonts.body, color: '#320F0F', fontSize: 12, letterSpacing: -0.15 },
  empty: { minHeight: 175, justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 20 },
  emptyHint: { fontFamily: fonts.body, color: colors.muted, textAlign: 'center', fontSize: 13 },
  firstRecordTarget: { minHeight: touchTarget, justifyContent: 'center' },
  firstRecord: {
    fontFamily: fonts.strong,
    fontSize: 14,
    color: colors.white,
    backgroundColor: colors.primary,
    textAlign: 'center',
    borderRadius: 16,
    overflow: 'hidden',
    paddingVertical: 9,
    paddingHorizontal: 24,
  },
  profileHead: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 16 },
  profileAvatar: { width: 43, height: 43, borderRadius: 22, borderWidth: 1, flexShrink: 0 },
  profileName: { fontFamily: fonts.strong, fontSize: 22, color: colors.ink, letterSpacing: -0.3, flexShrink: 1 },
  profileList: { paddingHorizontal: 16, backgroundColor: colors.surface, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  profileRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  profileRowLast: { borderBottomWidth: 0 },
  tabs: { flexDirection: 'row', backgroundColor: colors.tabs },
  tab: { flex: 1, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  tallTab: { minHeight: 72 },
  tabActive: { backgroundColor: colors.white },
  tabInactive: { backgroundColor: colors.tabInactiveBg },
  feedback: { gap: 6 },
});
