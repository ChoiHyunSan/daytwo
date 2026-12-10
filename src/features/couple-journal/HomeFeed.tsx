import { ChevronDown, ChevronLeft, ChevronRight, Clock, Plus, Shuffle } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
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

function HomePhotoCarousel({
  entry,
  media,
  columns,
  onOpen,
}: {
  entry: DaylogEntry;
  media: Record<string, string>;
  columns: boolean;
  onOpen: (index: number) => void;
}) {
  const ids = entry.media;
  const count = ids.length;
  const [position, setPosition] = useState(0);
  const [photoWidth, setPhotoWidth] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const swipedRef = useRef(false);
  const nativePaging = Platform.OS !== 'web' && count > 1;

  function movePhoto(direction: number) {
    const next = Math.min(count - 1, Math.max(0, position + direction));
    if (nativePaging && photoWidth > 0) {
      scrollRef.current?.scrollTo({ x: next * photoWidth, animated: true });
    }
    setPosition(next);
  }

  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) =>
          count > 1 && numberActiveTouches === 1 && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.35,
        onPanResponderGrant: () => {
          swipedRef.current = true;
        },
        onPanResponderRelease: (_, { dx, dy }) => {
          if (Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            setPosition((prev) => Math.min(count - 1, Math.max(0, prev + (dx < 0 ? 1 : -1))));
          }
          setTimeout(() => {
            swipedRef.current = false;
          }, 80);
        },
        onPanResponderTerminate: () => {
          swipedRef.current = false;
        },
      }),
    [count],
  );

  if (count === 1) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${entry.title} 사진 보기`}
        onPress={() => onOpen(0)}
        style={({ pressed }) => [!columns && styles.cover, pressed && ui.dim]}
      >
        <PhotoMedia id={ids[0]} mime={media[ids[0]]} portrait />
      </Pressable>
    );
  }

  return (
    <View
      style={[!columns && styles.cover, styles.carouselWrap]}
      onLayout={nativePaging ? ({ nativeEvent }) => setPhotoWidth(nativeEvent.layout.width) : undefined}
    >
      {nativePaging && photoWidth > 0 ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onMomentumScrollEnd={({ nativeEvent }) => {
            const idx = Math.min(count - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / photoWidth)));
            setPosition(idx);
          }}
          onScrollEndDrag={({ nativeEvent }) => {
            const idx = Math.min(count - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / photoWidth)));
            setPosition(idx);
          }}
        >
          {ids.map((id, idx) => (
            <Pressable
              key={`${id}-${idx}`}
              accessibilityRole="button"
              accessibilityLabel={`${entry.title} 사진 보기`}
              onPress={() => onOpen(idx)}
              style={{ width: photoWidth }}
            >
              <PhotoMedia id={id} mime={media[id]} portrait />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View
          {...swipe.panHandlers}
          style={Platform.OS === 'web' ? styles.photoSwipe : undefined}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${entry.title} 사진 보기`}
            onPress={() => {
              if (!swipedRef.current) onOpen(position);
            }}
            style={({ pressed }) => pressed && ui.dim}
          >
            <PhotoMedia id={ids[position]} mime={media[ids[position]]} portrait />
          </Pressable>
        </View>
      )}
      {position > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${entry.title} 이전 사진`}
          onPress={() => movePhoto(-1)}
          style={[styles.photoArrow, styles.photoArrowLeft]}
        >
          <ChevronLeft size={16} color="rgba(43, 43, 43, 0.55)" strokeWidth={2.1} />
        </Pressable>
      )}
      {position < count - 1 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${entry.title} 다음 사진`}
          onPress={() => movePhoto(1)}
          style={[styles.photoArrow, styles.photoArrowRight]}
        >
          <ChevronRight size={16} color="rgba(43, 43, 43, 0.55)" strokeWidth={2.1} />
        </Pressable>
      )}
    </View>
  );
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
  onViewRecord: (id: string, reply?: boolean, index?: number) => void;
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
              <HomePhotoCarousel
                entry={recent}
                media={data.media}
                columns={columns}
                onOpen={(photoIndex) => onViewRecord(recent.id, false, photoIndex)}
              />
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
  carouselWrap: { position: 'relative' },
  photoSwipe: { touchAction: 'pan-y' } as ViewStyle & { touchAction: 'pan-y' },
  photoArrow: {
    position: 'absolute',
    top: '46%',
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  photoArrowLeft: { left: 8 },
  photoArrowRight: { right: 8 },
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
