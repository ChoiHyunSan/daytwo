import { ChevronDown, ChevronRight, Clock, Plus, Shuffle } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { weekdayOf } from '../../shared/domain/holidays';
import { dateLabel, type DaylogEntry, type Mood } from '../../shared/domain/model';
import { colors, fonts, IconButton, touchTarget, ui } from '../../shared/ui/ui';
import { symbolPalette, type CoupleJournal, type PersonIndex, type SymbolColors } from './coupleJournal';
import { MoodChoices, PhotoMedia } from './PhotoMedia';
import { MenuOption, popoverStyles } from './MenuOption';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const indexName = (index: PersonIndex) => (index === 0 ? '파트너' : '나');

function stripLeadingTitle(title: string, note: string): string {
  const cleanTitle = title.trim();
  const cleanNote = note.trim();
  if (!cleanNote || cleanNote === cleanTitle) return '';
  if (cleanTitle && cleanNote.startsWith(cleanTitle)) {
    const rest = cleanNote.slice(cleanTitle.length).replace(/^\s*\n?/, '').trim();
    return rest;
  }
  return cleanNote;
}

export function HomeFeed({
  data,
  feed,
  symbolColors,
  columns,
  randomOrder,
  sortMenu,
  onToggleSortMenu,
  onSortFeed,
  onAddRecord,
  onOpenAuthor,
  onViewRecord,
  onChangeMood,
}: {
  data: CoupleJournal;
  feed: DaylogEntry[];
  symbolColors: SymbolColors;
  columns: boolean;
  randomOrder?: string[];
  sortMenu: boolean;
  onToggleSortMenu: () => void;
  onSortFeed: (shuffle: boolean) => void;
  onAddRecord: () => void;
  onOpenAuthor: (authorIndex: PersonIndex) => void;
  onViewRecord: (id: string, reply?: boolean) => void;
  onChangeMood: (recordId: string, mood?: Mood) => void;
}) {
  return (
    <View style={[styles.feed, columns && styles.feedColumn]}>
      {!!feed.length && (
        <View style={styles.link}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="데이로그 정렬"
            accessibilityState={{ expanded: sortMenu }}
            onPress={onToggleSortMenu}
            style={styles.sortButton}
          >
            <View style={styles.sortIcon}>
              <ChevronDown size={14} color={colors.active} />
            </View>
            <Text style={styles.sortLabel}>{randomOrder ? '랜덤순' : '최신순'}</Text>
          </Pressable>
          <View style={ui.grow} />
          <IconButton label="기록 추가" icon={Plus} onPress={onAddRecord} />
        </View>
      )}

      {sortMenu && !!feed.length && (
        <View style={styles.sortMenu}>
          <Text style={popoverStyles.title}>정렬</Text>
          <MenuOption
            icon={Clock}
            title="최신순"
            detail="최근 로그부터"
            active={!randomOrder}
            onPress={() => onSortFeed(false)}
          />
          <MenuOption
            icon={Shuffle}
            title="랜덤순"
            detail="추억이 무작위로 섞여요"
            active={!!randomOrder}
            onPress={() => onSortFeed(true)}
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
              onPress={() => onOpenAuthor(authorIndex)}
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
                onPress={() => onViewRecord(recent.id)}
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
                onChange={(mood) => onChangeMood(recent.id, mood)}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={recent.title}
                onPress={() => onViewRecord(recent.id)}
                style={({ pressed }) => pressed && ui.pressed}
              >
                <Text numberOfLines={1} ellipsizeMode="tail" style={ui.label}>
                  {recent.title}
                </Text>
                {(() => {
                  const subNote = stripLeadingTitle(recent.title, recent.note);
                  return subNote ? (
                    <Text numberOfLines={2} ellipsizeMode="tail" style={ui.muted}>
                      {subNote}
                    </Text>
                  ) : null;
                })()}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={index === 0 ? '코멘트 남기기' : `${recent.title} 코멘트 남기기`}
                onPress={() => onViewRecord(recent.id, true)}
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
            onPress={onAddRecord}
            style={({ pressed }) => [styles.firstRecordTarget, pressed && ui.dim]}
          >
            <Text style={styles.firstRecord}>첫 데이로그 남기기</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  feed: { borderTopWidth: 1, borderColor: colors.line, marginTop: 22, paddingTop: 6 },
  feedColumn: { flex: 1, minWidth: 0, marginTop: 4, borderTopWidth: 0, paddingTop: 0 },
  link: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget, gap: 10 },
  sortButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: touchTarget, paddingHorizontal: 4 },
  sortIcon: { borderRadius: 12, backgroundColor: colors.tabs, padding: 4 },
  sortLabel: { fontFamily: fonts.strong, fontSize: 14, color: colors.active, letterSpacing: -0.2 },
  sortMenu: {
    alignSelf: 'flex-start',
    width: 176,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#AE2B6C',
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 2,
    marginBottom: 8,
    boxShadow: '0px 4px 12px rgba(92, 48, 66, 0.14)',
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
});
