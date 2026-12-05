import { CalendarDays, Check, ChevronRight, Plus, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { art } from './art';
import { dateLabel } from './model';
import type { Entry, PlanCategory, PlanState } from './model';
import { Button, colors, fonts, Notice, ui } from './ui';

const states: Record<PlanState, string> = { wish: '소원', want: '하고 싶어요', scheduled: '예정되어 있어요', done: '완료했어요' };
const categories: Record<PlanCategory, string> = { go: '가보고 싶은 곳', eat: '먹어보고 싶은 것', do: '함께하고 싶은 것' };

export function Plans({ wishes, entries, add, edit, update, write, switchView, shared }: {
  wishes: boolean; entries: Entry[]; add: () => void; edit: (entry: Entry) => void;
  update: (entry: Entry, changed: Partial<Entry>) => Promise<void>; write: (plan: Entry) => void;
  switchView: () => void; shared: boolean;
}) {
  const [status, setStatus] = useState<PlanState | 'all'>('all');
  const [category, setCategory] = useState<PlanCategory | 'all'>('all');
  const [favorites, setFavorites] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const shown = entries.filter(({ kind, planStatus, planCategory, favorite }) => kind === 'plan' &&
    (wishes ? planStatus === 'wish' : planStatus !== 'wish') && (status === 'all' || planStatus === status) &&
    (category === 'all' || planCategory === category) && (!favorites || favorite))
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));

  async function commit(entry: Entry, changed: Partial<Entry>) {
    if (busy) return;
    setBusy(entry.id);
    setError('');
    try { await update(entry, changed); }
    catch (error) { setError(error instanceof Error ? error.message : '약속을 저장할 수 없어요.'); }
    finally { setBusy(''); }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {wishes ? <Image source={art.wishBox} accessible={false} style={styles.box} /> : <View style={styles.intro}>
        <Text style={ui.label}>우리, 아직도 할 게 많아요!</Text>
        <Text style={ui.muted}>하고 싶은 것들을 함께해요 ♡</Text>
      </View>}
      {shared && <Text style={ui.muted}>커플 공유 공간</Text>}
      {error && <Notice text={error} error />}
      {!wishes && <>
        <View style={styles.filters}>
          {(['all', 'scheduled', 'want', 'done'] as const).map((item) => (
            <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === status }}
              onPress={() => setStatus(item)} style={[styles.pill, item === status && styles.selected]}>
              <Text style={[styles.pillLabel, item === status && styles.selectedText]}>{item === 'all' ? '전체' : states[item]}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.filters}>
          {(['all', 'go', 'eat', 'do'] as const).map((item) => (
            <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === category }}
              onPress={() => setCategory(item)} style={[styles.pill, item === category && styles.selected]}>
              <Text style={[styles.pillLabel, item === category && styles.selectedText]}>{item === 'all' ? '모든 카테고리' : categories[item]}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" accessibilityState={{ selected: favorites }}
            onPress={() => setFavorites(!favorites)} style={[styles.pill, favorites && styles.selected]}>
            <Text style={[styles.pillLabel, favorites && styles.selectedText]}>즐겨찾기</Text>
          </Pressable>
        </View>
      </>}
      {shown.length ? shown.map((entry) => (
        <View key={entry.id} style={styles.record}>
          <View style={styles.row}>
            {!wishes && <Pressable accessibilityRole="checkbox" accessibilityLabel={entry.title + ' 완료'}
              accessibilityState={{ checked: entry.planStatus === 'done', disabled: !!busy }} disabled={!!busy}
              onPress={() => void commit(entry, { planStatus: entry.planStatus === 'done' ? 'want' : 'done' })}
              style={[styles.check, entry.planStatus === 'done' && styles.checked]}>
              {entry.planStatus === 'done' && <Check size={16} color={colors.white} />}
            </Pressable>}
            <Pressable accessibilityRole="button" onPress={() => edit(entry)} style={styles.titleCell}>
              <View style={ui.grow}><Text style={ui.label}>{entry.title}</Text>
                <Text style={ui.muted}>{entry.date ? dateLabel(entry.date) : '날짜 미정'}{entry.location ? ' · ' + entry.location : ''}</Text>
              </View><ChevronRight size={18} color={colors.muted} />
            </Pressable>
            {!wishes && <Pressable accessibilityRole="button" accessibilityLabel={entry.title + ' 즐겨찾기'}
              accessibilityState={{ selected: !!entry.favorite }} disabled={!!busy}
              onPress={() => void commit(entry, { favorite: !entry.favorite })} style={styles.star}>
              <Star size={18} color={colors.forest} fill={entry.favorite ? colors.forest : 'none'} />
            </Pressable>}
          </View>
          {wishes ? <Button title="약속 목록으로 옮기기" variant="outline" disabled={!!busy} onPress={() => void commit(entry, { planStatus: entry.date ? 'scheduled' : 'want' })} />
            : entry.planStatus === 'done' && <Button title="이 약속의 일기 쓰기" variant="outline" onPress={() => write(entry)} />}
        </View>
      )) : <Text style={ui.muted}>{wishes ? '함께 이루고 싶은 소원을 담아 보세요.' : '아직 약속이 없어요. 함께 하고 싶은 일을 추가해 보세요.'}</Text>}
      <Button title={wishes ? '소원 추가하기' : '새로운 약속 추가하기'} icon={Plus} onPress={add} />
      <Button title={wishes ? '약속 목록 보기' : '소원 상자 열기'} icon={CalendarDays} variant="outline" onPress={switchView} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 9 },
  intro: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 13, alignItems: 'center', gap: 3 },
  box: { width: '100%', height: 146, resizeMode: 'cover', borderRadius: 21 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { justifyContent: 'center', minHeight: 38, borderRadius: 20, backgroundColor: colors.lavender, paddingHorizontal: 9 },
  selected: { backgroundColor: colors.forest },
  pillLabel: { fontFamily: fonts.strong, color: colors.ink, fontSize: 12 },
  selectedText: { color: colors.white },
  record: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 17, padding: 9, gap: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  titleCell: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.forest, borderColor: colors.forest },
  star: { width: 39, height: 43, alignItems: 'center', justifyContent: 'center' },
});
