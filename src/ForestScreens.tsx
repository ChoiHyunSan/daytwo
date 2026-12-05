import { ChevronLeft, ChevronRight, Pencil, Plus, Search } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { art, Drawing } from './art';
import { Attachment } from './Editor';
import { calendarMonth, chooseAcorns, dateLabel, dateTime, daysBetween, eligibleDiaries, shiftMonth } from './model';
import type { Entry, Occasion, Profile, Session, Space } from './model';
import { Button, colors, Field, fonts, IconButton, ui } from './ui';

type DiaryItem = { record: Entry; shared: boolean };
const wheel = ['일', '월', '화', '수', '목', '금', '토'];
export const sky = '#D6E4F8';
const grass = '#CCD180';
const rose = '#E99588';

export function ForestSplash() {
  return (
    <View style={styles.splash} accessibilityLabel="도토리데이 불러오는 중">
      <Image source={art.logo} accessible={false} style={styles.splashLogo} />
      <Text style={styles.label}>우리의 추억이 조금씩 자라는 중 ♡</Text>
      <Image source={art.splashLandscape} accessible={false} style={styles.splashLandscape} />
    </View>
  );
}

export function ForestHome({ profile, today, acorns, editProfile, write, tree, calendar, diary, plans, todayWritten }: {
  profile: Profile; today: string; acorns: number; editProfile: () => void; write: () => void; tree: () => void; calendar: () => void; diary: () => void; plans: () => void; todayWritten: boolean;
}) {
  const elapsed = profile.startDate ? daysBetween(profile.startDate, today) : 0;
  return (
    <View style={styles.home}>
      <Image accessible={false} source={art.cloud} style={styles.homeCloud} />
      <Pressable accessibilityRole="button" accessibilityLabel="함께한 날 편집" onPress={editProfile} style={styles.hero}>
        <View style={styles.heroText}>
          <Text style={styles.label}>{profile.name || '우리 사귄지'}</Text>
          <Text style={styles.days}>{profile.startDate ? elapsed >= 0 ? elapsed + 1 + '일째' : 'D-' + -elapsed : '만난 날 정하기'} <Text style={styles.heart}>♥</Text></Text>
          {profile.startDate && <Text style={styles.muted}>{dateLabel(profile.startDate)} ({wheel[new Date(dateTime(profile.startDate)).getUTCDay()]})</Text>}
        </View>
        <Image source={art.coupleCard} accessible={false} style={styles.couple} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="우리의 도토리 나무" onPress={tree} style={styles.forestTile}>
        <Image source={art.tree} resizeMode="contain" accessible={false} style={styles.fullImage} />
        <View style={styles.treeLabel}>
          <Text style={styles.signText}>우리의 도토리 나무</Text>
          <Text style={styles.signText}>지금까지 {acorns}개의 도토리!</Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={write} style={styles.write}>
        <Pencil size={20} color={colors.ink} />
        <Text style={styles.label}>{todayWritten ? '오늘의 일기 보기' : '오늘도 일기를 써볼까요?'}</Text>
        <ChevronRight size={18} color={colors.ink} />
      </Pressable>
      <View style={styles.shortcuts}>
        {[
          { label: '추억 나무', icon: art.treeIcon, action: tree },
          { label: '약속 목록', icon: art.acorn, action: plans },
          { label: '캘린더', icon: art.calendar, action: calendar },
          { label: '다이어리', icon: art.diary, action: diary },
        ].map(({ label, icon, action }) => (
          <Pressable key={label} accessibilityRole="button" onPress={action} style={styles.shortcut}>
            <Drawing source={icon} size={28} /><Text style={styles.muted}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function ForestTree({ entries, days, write, open }: { entries: DiaryItem[]; days: number; write: () => void; open: (item: DiaryItem) => void }) {
  const swing = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(1)).current;
  const seen = useRef<string[]>([]);
  const latest = useRef<string[]>([]);
  const [dropped, setDropped] = useState<string[]>([]);
  const [reduced, setReduced] = useState(false);
  const diaries = eligibleDiaries(entries.map(({ record }) => record));
  const spots = [
    { left: '22%', top: '13%' }, { left: '44%', top: '11%' }, { left: '73%', top: '16%' },
    { left: '8%', top: '28%' }, { left: '33%', top: '32%' }, { left: '57%', top: '30%' },
    { left: '84%', top: '34%' }, { left: '16%', top: '45%' }, { left: '72%', top: '47%' },
  ] as const;
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);

  function reveal() {
    const result = chooseAcorns(diaries, seen.current, latest.current);
    const ids = result.drawn.map(({ id }) => id);
    seen.current = result.history;
    latest.current = ids;
    setDropped(ids);
    if (!reduced) {
      drop.setValue(0);
      Animated.spring(drop, { toValue: 1, friction: 4, tension: 63, useNativeDriver: true }).start();
    }
  }

  function finish() {
    if (!diaries.length) return;
    Animated.spring(swing, { toValue: 0, bounciness: 13, useNativeDriver: true }).start(({ finished }) => { if (finished) reveal(); });
  }

  function shake() {
    if (reduced) { reveal(); return; }
    Animated.sequence([
      Animated.timing(swing, { toValue: -7, duration: 100, useNativeDriver: true }),
      Animated.timing(swing, { toValue: 7, duration: 130, useNativeDriver: true }),
      Animated.spring(swing, { toValue: 0, bounciness: 13, useNativeDriver: true }),
    ]).start(({ finished }) => { if (finished) reveal(); });
  }

  const gesture = PanResponder.create({
    onMoveShouldSetPanResponder: (_event, state) => Boolean(diaries.length) && !reduced && Math.abs(state.dx) > 8 && Math.abs(state.dx) > Math.abs(state.dy),
    onPanResponderMove: (_event, state) => swing.setValue(Math.max(-9, Math.min(9, state.dx / 8))),
    onPanResponderRelease: finish,
    onPanResponderTerminate: () => swing.setValue(0),
  });

  function openRecord(id: string) {
    const item = entries.find(({ record }) => record.id === id);
    if (item) open(item);
  }

  return (
    <View style={styles.treeScreen}>
      {days >= 100 && days % 100 === 0 && <Text style={styles.plaqueLabel}>{days}일을 축하해요! ♥</Text>}
      <View style={styles.plaque}>
        <Text style={styles.plaqueLabel}>지금까지 모은 도토리</Text>
        <Text accessibilityLiveRegion="polite" style={styles.label}>{diaries.length}개! ♡</Text>
      </View>
      <Animated.View {...gesture.panHandlers} style={[styles.treeScene,
        { transform: [{ rotate: swing.interpolate({ inputRange: [-12, 12], outputRange: ['-12deg', '12deg'] }) }] }]}>
        <Image source={art.celebration} resizeMode="contain" accessible={false} style={styles.fullImage} />
        {diaries.slice(-spots.length).map(({ id, title }, index) => (
          <Pressable key={id} accessibilityRole="button" accessibilityLabel={'도토리: ' + title}
            onPress={() => openRecord(id)} style={[styles.acornSpot, spots[index]]}>
          </Pressable>
        ))}
      </Animated.View>
      {!!dropped.length && <Animated.View accessibilityLiveRegion="polite" style={[styles.fallen, {
        transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-32, 0] }) }],
      }]}>
        {dropped.map((id) => {
          const entry = diaries.find((record) => record.id === id);
          return entry && <Button key={id} title={entry.title} variant="outline" onPress={() => openRecord(id)} />;
        })}
      </Animated.View>}
      <View style={styles.treeMessage}>
        <Text style={styles.label}>{diaries.length ? '우리의 추억이 쌓일수록 더 멋진 나무가 돼요!' : '첫 일기를 남기면 도토리가 열려요.'}</Text>
      </View>
      <Button title="나무 흔들기" disabled={!diaries.length} onPress={shake} />
      <Button title="일기 쓰기" variant="outline" onPress={write} />
    </View>
  );
}

export function ForestCalendar({ today, entries, occasions, add, edit, mine, shared, session, space }: {
  today: string; entries: DiaryItem[]; occasions: Occasion[];
  add: (date: string) => void; edit: (item: DiaryItem) => void;
  mine: Record<string, string>; shared: Record<string, string>; session: Session | null; space: Space | null;
}) {
  const [current, setCurrent] = useState(today.slice(0, 7) + '-01');
  const [selected, setSelected] = useState(today);
  const month = new Date(dateTime(current));
  const days = calendarMonth(current);
  const marks = new Set([...entries.map((item) => item.record.date), ...occasions.map((occasion) => occasion.date)]);
  function move(delta: number) {
    const next = shiftMonth(current, delta);
    setCurrent(next);
    setSelected(next);
  }
  const shown = entries.filter(({ record }) => record.date === selected);
  const special = occasions.filter(({ date }) => date === selected);
  return (
    <View style={styles.page}>
      <View style={styles.monthLine}>
        <IconButton icon={ChevronLeft} label="이전 달" onPress={() => move(-1)} />
        <Text style={styles.month}>{month.getUTCFullYear()}년 {month.getUTCMonth() + 1}월</Text>
        <IconButton icon={ChevronRight} label="다음 달" onPress={() => move(1)} />
      </View>
      <View style={styles.week}>{wheel.map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}</View>
      {Array.from({ length: 6 }, (_, index) => (
        <View key={index} style={styles.week}>
          {days.slice(index * 7, index * 7 + 7).map((day) => (
            <Pressable key={day} accessibilityRole="button" accessibilityLabel={day} accessibilityState={{ selected: day === selected }}
              onPress={() => setSelected(day)} style={styles.day}>
              <View style={[styles.dayCircle, day === selected && styles.daySelected]}>
                <Text style={[styles.dayText, day.slice(0, 7) !== current.slice(0, 7) && styles.dayOutside, day === selected && styles.daySelectedText]}>{Number(day.slice(8))}</Text>
              </View>
              {marks.has(day) && <View style={styles.dot} />}
            </Pressable>
          ))}
        </View>
      ))}
      <View style={styles.agenda}>
        <View style={styles.agendaHead}>
          <Text style={styles.label}>{dateLabel(selected)}</Text>
          <IconButton label="이 날짜에 일기 추가" icon={Plus} onPress={() => add(selected)} />
        </View>
        {special.map(({ id, title }) => <Text key={id} style={styles.label}>♡ {title}</Text>)}
        {shown.map((item) => {
          const { record, shared: isShared } = item;
          const mediaId = record.media[0];
          const mime = (isShared ? shared : mine)[mediaId];
          const remote = isShared && space && session ? { spaceId: space.id, token: session.token } : undefined;
          return (
            <View style={styles.diaryRow} key={record.id}>
              {mime && <Attachment id={mediaId} mime={mime} remote={remote} onPress={() => edit(item)} />}
              <Pressable accessibilityRole="button" onPress={() => edit(item)} style={styles.rowAction}>
                <Text style={styles.label}>{record.title}</Text>
                <ChevronRight size={17} color={colors.muted} />
              </Pressable>
            </View>
          );
        })}
        {!shown.length && !special.length ? <Text style={styles.muted}>이 날의 일기를 남겨요.</Text> : null}
      </View>
    </View>
  );
}

export function ForestDiary({ entries, acorns, session, space, mine, shared, edit, add, connect, comments }: {
  entries: DiaryItem[]; acorns: number; session: Session | null; space: Space | null;
  mine: Record<string, string>; shared: Record<string, string>;
  edit: (item: DiaryItem) => void; add: (shared: boolean) => void; connect: () => void;
  comments: (record: Entry) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'diary' | 'photos' | 'acorns'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const list = entries.filter(({ record }) => (filter !== 'photos' || record.media.length > 0) &&
    (filter !== 'diary' || !!record.note) &&
    (record.title + ' ' + record.note).toLowerCase().includes(query.toLowerCase().trim()))
    .sort((a, b) => b.record.date.localeCompare(a.record.date));
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.diary}>
      <View style={styles.agendaHead}>
        <View style={styles.filters}>
          {([['all', '전체'], ['diary', '일기'], ['photos', '사진'], ['acorns', '도토리']] as const).map(([key, label]) => (
            <Pressable key={key} accessibilityRole="button" onPress={() => setFilter(key)}
              accessibilityState={{ selected: filter === key }} style={[styles.pill, filter === key && styles.pillActive]}>
              <Text style={[styles.pillLabel, filter === key && styles.pillActiveText]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <IconButton label="일기 검색" icon={Search} onPress={() => { setSearchOpen(!searchOpen); setQuery(''); }} />
      </View>
      {searchOpen && <Field label="일기 검색어" value={query} onChangeText={setQuery} placeholder="제목 또는 내용" />}
      {filter === 'acorns' && (
        <View style={styles.agenda}>
          <Drawing source={art.acorn} size={32} />
          <Text style={styles.label}>내 나무에 도토리 {acorns}개</Text>
          <Text style={styles.muted}>일기를 남긴 날마다 도토리 하나를 모아요.</Text>
        </View>
      )}
      {filter !== 'acorns' && <View style={styles.fallen}>
        <Button title="일기 쓰기" icon={Pencil} onPress={() => add(false)} />
        {space ? <Button title="공유 일기 쓰기" variant="outline" onPress={() => add(true)} />
          : <Button title="커플 연결" variant="outline" onPress={connect} />}
      </View>}
      {filter !== 'acorns' && list.map((item, index) => {
        const { record, shared: isShared } = item;
        const mediaId = record.media[0];
        const mime = (isShared ? shared : mine)[mediaId];
        const remote = isShared && space && session ? { spaceId: space.id, token: session.token } : undefined;
        const covers = [art.coverCouple, art.coverHills, art.coverNight];
        return (
          <View key={record.id} style={styles.diaryRow}>
            <Pressable accessibilityRole="button" onPress={() => edit(item)} style={styles.rowAction}>
              {mime ? <Attachment id={mediaId} mime={mime} remote={remote} onPress={() => edit(item)} />
                : <Image accessible={false} source={covers[index % covers.length]} style={styles.cover} />}
              <View style={ui.grow}>
                <Text style={styles.muted}>{dateLabel(record.date)}{record.draft ? ' · 초안' : ''}</Text>
                <Text style={styles.label}>{record.title}</Text>
                {!!record.note && <Text style={styles.muted} numberOfLines={1}>{record.note}</Text>}
              </View>
            </Pressable>
            {isShared ? <Pressable accessibilityRole="button" onPress={() => comments(record)} style={styles.commentButton}><Text style={styles.label}>코멘트</Text></Pressable>
              : <Drawing source={art.acorn} size={22} />}
          </View>
        );
      })}
      {filter !== 'acorns' && !list.length && <Text style={styles.muted}>{query ? '검색 결과가 없어요.' : '아직 일기가 없어요.'}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  home: { backgroundColor: sky, flex: 1 },
  splash: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 17, backgroundColor: sky, paddingTop: 28 },
  splashLogo: { width: 146, height: 88, resizeMode: 'contain' },
  splashLandscape: { width: '100%', maxWidth: 360, height: 186, resizeMode: 'stretch', marginTop: 18 },
  homeCloud: { width: 79, height: 43, position: 'absolute', right: 41, top: 0 },
  hero: {
    marginHorizontal: 16, marginTop: 37, marginBottom: 11, minHeight: 112, justifyContent: 'center',
    padding: 16, borderRadius: 25, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white,
  },
  heroText: { alignSelf: 'flex-start', width: '75%', gap: 4, zIndex: 1 },
  days: { color: colors.ink, fontSize: 33, fontFamily: fonts.strong, letterSpacing: -1.5 },
  heart: { color: rose, fontSize: 22 },
  couple: { position: 'absolute', right: 0, top: -28, width: 120, height: 79, borderRadius: 15 },
  label: { color: colors.ink, fontFamily: fonts.strong, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  forestTile: { width: '100%', aspectRatio: 278 / 257, overflow: 'hidden' },
  fullImage: { width: '100%', height: '100%' },
  treeLabel: {
    position: 'absolute', top: '35.3%', left: '22%', right: '20%', height: '17.5%',
    paddingHorizontal: 3, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9BC8A',
  },
  signText: { color: colors.ink, fontFamily: fonts.strong, fontSize: 13, textAlign: 'center' },
  write: {
    backgroundColor: colors.white, marginHorizontal: 17, marginTop: 4, marginBottom: 14, minHeight: 50,
    borderRadius: 25, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 8,
  },
  shortcuts: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, paddingHorizontal: 8, paddingBottom: 8 },
  shortcut: { flex: 1, minHeight: 55, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  acornSpot: { position: 'absolute', width: '13%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 17, overflow: 'hidden' },
  fallen: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'center' },
  treeScreen: { backgroundColor: sky, padding: 14, gap: 10, flex: 1 },
  treeScene: { width: '100%', maxWidth: 360, alignSelf: 'center', aspectRatio: 273 / 382, borderRadius: 27, overflow: 'hidden' },
  plaque: { alignItems: 'center', alignSelf: 'center', backgroundColor: '#EAC293', borderWidth: 2, borderColor: '#B48C64', borderRadius: 17, paddingHorizontal: 18, paddingVertical: 9 },
  plaqueLabel: { color: colors.ink, fontFamily: fonts.strong, fontSize: 18, textAlign: 'center' },
  treeMessage: { backgroundColor: colors.white, borderRadius: 26, padding: 10, alignItems: 'center' },
  page: { padding: 16, gap: 6 },
  monthLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  month: { color: colors.ink, fontFamily: fonts.strong, fontSize: 18 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, color: colors.muted, fontSize: 13, textAlign: 'center', fontFamily: fonts.strong },
  day: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { height: 29, width: 29, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.forest },
  dayText: { color: colors.ink, fontFamily: fonts.strong, fontSize: 14 },
  dayOutside: { color: '#A89586' },
  daySelectedText: { color: colors.white },
  dot: { backgroundColor: '#B48560', borderRadius: 3, width: 5, height: 5, position: 'absolute', bottom: 2 },
  agenda: { borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 7, marginTop: 8 },
  agendaHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  diary: { paddingHorizontal: 15, paddingBottom: 19, gap: 9 },
  filters: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', flexShrink: 1, gap: 6 },
  pill: { alignItems: 'center', justifyContent: 'center', minHeight: 38, minWidth: 62, borderRadius: 22, backgroundColor: colors.lavender, paddingHorizontal: 10 },
  pillActive: { backgroundColor: colors.forest },
  pillLabel: { color: colors.ink, fontFamily: fonts.strong, fontSize: 12 },
  pillActiveText: { color: colors.white },
  diaryRow: { flexDirection: 'row', gap: 7, alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowAction: { alignItems: 'center', gap: 9, flexDirection: 'row', flex: 1 },
  cover: { width: 73, height: 68, borderRadius: 13 },
  commentButton: { minHeight: 44, justifyContent: 'center', borderRadius: 13, paddingHorizontal: 7, backgroundColor: colors.lavender },
});

export const grassTone = grass;
