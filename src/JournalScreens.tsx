import { CalendarDays, ChevronRight, Images, MapPin, Plus, UsersRound } from 'lucide-react-native';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Attachment, entryNames } from './Editor';
import { dateLabel } from './model';
import type { Entry, Kind, Space } from './model';
import { Button, Chip, colors, Empty, fonts, IconButton, SectionTitle, ui } from './ui';

export type Mode = 'mine' | 'shared';
const entryIcons = { event: CalendarDays, album: Images, place: MapPin, plan: CalendarDays };

function ScopeSwitch({ mode, select }: { mode: Mode; select: (mode: Mode) => void }) {
  return (
    <View style={styles.scope}>
      {([['mine', '내 기록'], ['shared', '공유 기록']] as const).map(([value, label]) => (
        <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: mode === value }}
          onPress={() => select(value)} style={[styles.scopeButton, mode === value && styles.scopeActive]}>
          <Text style={[styles.scopeLabel, mode === value && styles.activeLabel]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function RecordsScreen({ kind, mode, select, space, records, media, token, add, edit, openTogether }: {
  kind: Kind; mode: Mode; select: (mode: Mode) => void; space: Space | null; records: Entry[];
  media: Record<string, string>; token?: string; add: () => void; edit: (entry: Entry) => void; openTogether: () => void;
}) {
  const available = mode === 'mine' || space !== null;
  const Icon = entryIcons[kind];
  const list = records.filter((entry) => entry.kind === kind).sort((a, b) => (
    kind === 'event' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
  ));
  const remote = mode === 'shared' && space && token ? { spaceId: space.id, token } : undefined;
  return (
    <FlatList
      data={available ? list : []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <SectionTitle title={entryNames[kind]} detail={mode === 'shared' && space ? space.name : undefined}
            action={available && <IconButton label={`${entryNames[kind]} 추가`} icon={Plus} onPress={add} filled />} />
          <ScopeSwitch mode={mode} select={select} />
        </View>
      }
      ListEmptyComponent={
        available
          ? <Empty icon={Icon} title={`첫 ${entryNames[kind]} 기록을 남겨요`}
              detail={{ event: '기억할 날짜를 일정에 담아 보세요.', album: '사진과 영상을 모아 두세요.', place: '다녀온 곳과 가고 싶은 곳을 저장해 보세요.', plan: '함께하고 싶은 일을 저장해 보세요.' }[kind]}
              action={<Button title={`${entryNames[kind]} 추가`} icon={Plus} onPress={add} />} />
          : <Empty icon={UsersRound} title="공유 공간을 설정해 주세요"
              detail="초대 코드로 연결한 뒤 두 사람의 기록을 함께 볼 수 있어요."
              action={<Button title="함께 탭 열기" onPress={openTogether} />} />
      }
      renderItem={({ item }) => {
        const mediaId = item.media[0];
        const cover = mediaId ? media[mediaId] : '';
        return (
          <View style={styles.record}>
            {cover && <Attachment id={mediaId} mime={cover} remote={remote} onPress={() => edit(item)} />}
            <Pressable accessibilityRole="button" style={styles.recordAction} onPress={() => edit(item)}>
              {!cover && <View style={styles.occasionIcon}><Icon size={20} color={colors.forest} /></View>}
              <View style={ui.grow}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={ui.muted}>{dateLabel(item.date)}{item.location ? ` · ${item.location}` : ''}</Text>
                {item.note ? <Text style={ui.muted} numberOfLines={1}>{item.note}</Text> : null}
              </View>
              {item.annual && <Chip label="매년" />}
              {item.kind === 'place' && <Chip label={item.visited ? '다녀옴' : '가고 싶어요'} />}
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  occasionIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { color: colors.ink, fontSize: 16, fontFamily: fonts.strong, lineHeight: 21 },
  list: { paddingHorizontal: 20, paddingBottom: 26, gap: 9 },
  listHeader: { marginBottom: 8 },
  scope: { flexDirection: 'row', backgroundColor: colors.lavender, borderRadius: 15, padding: 4, gap: 4 },
  scopeButton: { flex: 1, minHeight: 43, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingHorizontal: 8 },
  scopeActive: { backgroundColor: colors.forest },
  scopeLabel: { color: colors.forest, fontFamily: fonts.strong, fontSize: 14 },
  activeLabel: { color: colors.white },
  record: { backgroundColor: colors.white, borderRadius: 17, borderColor: colors.line, borderWidth: 1, flexDirection: 'row', alignItems: 'center', padding: 10, gap: 10 },
  recordAction: { flex: 1, minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 9 },
});
