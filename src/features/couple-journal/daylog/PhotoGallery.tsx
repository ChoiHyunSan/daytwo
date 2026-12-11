import { Copy, Plus, UserRound, UsersRound } from 'lucide-react-native';
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { DaylogEntry } from '../../../shared/domain/model';
import { hapticLight } from '../../../shared/ui/haptics';
import { PullToRefresh } from '../../../shared/ui/PullToRefresh';
import { colors, touchTarget, ui, useLayout } from '../../../shared/ui/ui';
import { PhotoMedia } from './PhotoMedia';

export function PhotoGallery({
  records,
  media,
  pair,
  owner,
  tab,
  setTab,
  dress,
  open,
  add,
  scrollTopTick = 0,
  refreshing = false,
  onRefresh,
}: {
  records: DaylogEntry[];
  media: Record<string, string>;
  pair: ReactElement;
  open: (entry: DaylogEntry, index: number) => void;
  add: () => void;
  owner: 'mine' | 'partner';
  tab: 'single' | 'together';
  setTab: (tab: 'single' | 'together') => void;
  dress?: () => void;
  scrollTopTick?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const listRef = useRef<FlatList<DaylogEntry | null>>(null);
  const tabState = useRef({ tab, setTab });
  tabState.current = { tab, setTab };

  useEffect(() => {
    if (scrollTopTick > 0) listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [scrollTopTick]);

  const tabSwipe = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetX([-16, 16])
        .failOffsetY([-12, 12])
        .onEnd((event) => {
          if (Math.abs(event.translationX) < 42 && Math.abs(event.velocityX) < 400) return;
          const { tab: currentTab, setTab: changeTab } = tabState.current;
          if (event.translationX < 0 && currentTab === 'single') {
            hapticLight();
            changeTab('together');
          } else if (event.translationX > 0 && currentTab === 'together') {
            hapticLight();
            changeTab('single');
          }
        }),
    [],
  );

  const { width } = useLayout();
  const columns = width >= 620 ? 4 : 3;
  const tileWidth = (width - 2 * (columns - 1)) / columns;
  const modes = [
    ['single', owner === 'partner' ? '파트너 데이로그' : '내 데이로그', UserRound],
    ['together', '함께 데이로그', UsersRound],
  ] as const;
  const showAddTile = !(owner === 'partner' && tab === 'single');
  const gridData: (DaylogEntry | null)[] = showAddTile ? [...records, null] : records;

  return (
    <GestureDetector gesture={tabSwipe}>
      <View style={ui.grow}>
      <PullToRefresh refreshing={refreshing} onRefresh={onRefresh} enabled={Boolean(onRefresh)}>
        {({ onScroll, scrollProps }) => (
      <FlatList
        ref={listRef}
        key={`${columns}-${owner}-${tab}`}
        data={gridData}
        keyExtractor={(item) => item?.id ?? 'add'}
        numColumns={columns}
        columnWrapperStyle={styles.galleryRow}
        contentContainerStyle={styles.gallery}
        initialNumToRender={12}
        maxToRenderPerBatch={9}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        {...scrollProps}
        onScroll={onScroll}
        ListHeaderComponent={
          <>
            {dress ? (
              <Pressable accessibilityRole="button" accessibilityLabel="데이로그 아바타 꾸미기" onPress={dress}>
                {pair}
              </Pressable>
            ) : (
              <View accessibilityLabel="파트너 코디 세트">{pair}</View>
            )}
            <View style={styles.galleryModes}>
              {modes.map(([mode, label, Icon]) => {
                const selected = tab === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="tab"
                    accessibilityLabel={label}
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    onPress={() => setTab(mode)}
                    style={[styles.galleryMode, selected && styles.gallerySelected]}
                  >
                    <Icon size={20} color={selected ? colors.primary : colors.muted} />
                  </Pressable>
                );
              })}
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyGallery}>
            <Text style={ui.muted}>아직 등록된 데이로그가 없어요.</Text>
          </View>
        }
        renderItem={({ item }) => {
          if (!item) {
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="기록 추가"
                onPress={add}
                style={({ pressed }) => [styles.addTile, { width: tileWidth }, pressed && ui.pressed]}
              >
                <Plus size={26} color={colors.ink} />
              </Pressable>
            );
          }
          const id = item.media[0];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => open(item, 0)}
              style={{ width: tileWidth }}
            >
              <PhotoMedia id={id} mime={id ? media[id] : undefined} portrait />
              {item.media.length > 1 && (
                <View style={styles.multiplePhotos}>
                  <Copy size={15} color={colors.white} />
                </View>
              )}
              {!id && (
                <Text numberOfLines={1} ellipsizeMode="tail" style={styles.tileTitle}>
                  {item.title}
                </Text>
              )}
            </Pressable>
          );
        }}
      />
        )}
      </PullToRefresh>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  gallery: { flexGrow: 1, paddingBottom: 24, gap: 2 },
  galleryRow: { gap: 2 },
  galleryModes: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  galleryMode: {
    flex: 1,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderColor: 'transparent',
  },
  gallerySelected: { borderColor: '#D86C93' },
  emptyGallery: { alignItems: 'center', paddingVertical: 48 },
  multiplePhotos: {
    position: 'absolute',
    top: 7,
    right: 7,
    borderRadius: 6,
    padding: 3,
    backgroundColor: 'rgba(20, 14, 18, 0.26)',
  },
  tileTitle: { ...ui.muted, paddingHorizontal: 4, paddingVertical: 2 },
  addTile: { aspectRatio: 4 / 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAEAEA' },
});
