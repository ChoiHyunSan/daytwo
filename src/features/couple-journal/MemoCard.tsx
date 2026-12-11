import {
  Check, ChevronDown, ChevronLeft, Image as ImageIcon, List, Star, Trash2,
} from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { hapticLight, hapticMedium, hapticSelection } from '../../shared/ui/haptics';
import { colors, fonts, ui } from '../../shared/ui/ui';
import {
  clampWidgetHeight, nextWidgetSize, snapWidgetSize, widgetHeights, type MemoNote, type WidgetSize,
} from './coupleJournal';

export type WidgetEditMode = 'reorder' | 'resize' | 'delete' | 'pin' | null;

const sizeLabels: Record<WidgetSize, string> = { sm: '소', md: '중', lg: '대' };
const checklistRowPitch = 18.5;

export function MemoCard({
  memo,
  context,
  editMode = null,
  onOpen,
  onOpenBoard,
  onToggleItem,
  onToggleCollapse,
  onResize,
  onResizeStateChange,
  onDelete,
  onTogglePin,
  onLongPress,
}: {
  memo: MemoNote;
  context: 'home' | 'board';
  editMode?: WidgetEditMode;
  onOpen: () => void;
  onOpenBoard?: () => void;
  onToggleItem: (itemId: string) => void;
  onToggleCollapse?: () => void;
  onResize?: (size: WidgetSize) => void;
  onResizeStateChange?: (resizing: boolean) => void;
  onDelete?: () => void;
  onTogglePin?: () => void;
  onLongPress?: () => void;
}) {
  const isHome = context === 'home';
  const hasTitle = Boolean(memo.title.trim());
  const canCollapse = !isHome && hasTitle && Boolean(onToggleCollapse);
  const collapsed = canCollapse && Boolean(memo.collapsed);

  const [liveHeight, setLiveHeight] = useState<number | null>(null);
  const dragStartHeight = useRef(widgetHeights[memo.size]);
  const lastSnapped = useRef<WidgetSize>(memo.size);
  const dragged = useRef(false);
  const baseHeight = collapsed ? widgetHeights.sm : widgetHeights[memo.size];
  const currentHeight = liveHeight ?? baseHeight;
  const previewSize = snapWidgetSize(currentHeight);
  const isCompact = currentHeight <= widgetHeights.sm + 12;
  const isSingleRow = collapsed || isCompact;

  const callbacks = useRef({ onResize, onResizeStateChange, baseHeight, size: memo.size });
  callbacks.current = { onResize, onResizeStateChange, baseHeight, size: memo.size };

  const resizePan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          dragged.current = false;
          dragStartHeight.current = callbacks.current.baseHeight;
          lastSnapped.current = callbacks.current.size;
          setLiveHeight(callbacks.current.baseHeight);
          callbacks.current.onResizeStateChange?.(true);
        },
        onPanResponderMove: (_, { dy }) => {
          if (Math.abs(dy) > 4) dragged.current = true;
          const nextH = clampWidgetHeight(dragStartHeight.current + dy);
          const nextSnap = snapWidgetSize(nextH);
          if (nextSnap !== lastSnapped.current) {
            lastSnapped.current = nextSnap;
            hapticSelection();
          }
          setLiveHeight(nextH);
        },
        onPanResponderRelease: (_, { dy }) => {
          setLiveHeight(null);
          callbacks.current.onResizeStateChange?.(false);
          if (!dragged.current) {
            hapticSelection();
            callbacks.current.onResize?.(nextWidgetSize(callbacks.current.size));
          } else {
            const snapped = snapWidgetSize(clampWidgetHeight(dragStartHeight.current + dy));
            callbacks.current.onResize?.(snapped);
          }
        },
        onPanResponderTerminate: () => {
          setLiveHeight(null);
          callbacks.current.onResizeStateChange?.(false);
        },
      }),
    [],
  );

  // Checked checklist items automatically move to the bottom of the widget
  const sortedItems = useMemo(
    () => [...memo.items.filter((item) => !item.done), ...memo.items.filter((item) => item.done)],
    [memo.items],
  );

  const canShowStar = !isHome && !editMode && Boolean(onTogglePin);
  const showPinChip = editMode === 'pin' && Boolean(onTogglePin);
  const showDeleteChip = editMode === 'delete' && Boolean(onDelete);
  const hasFooterControl = canShowStar || showPinChip || showDeleteChip;
  const showInlineControl = isSingleRow && hasFooterControl;
  const showFooterRow = !isSingleRow && (hasFooterControl || memo.images.length > 0);
  const showHeaderRow = hasTitle || isHome;

  const bodyFontSize = Math.min(13, Math.max(10.5, (memo.fontSize ?? 15) - 3.5));
  const bodyLineHeight = Math.round(bodyFontSize * 1.32);
  const titleColor = memo.textColor ?? colors.ink;

  // Exact vertical budget so body/checklist NEVER overlaps the bottom star/footer controls
  const verticalPadding = isSingleRow ? 12 : showFooterRow ? 13 : 17;
  const headerOverhead = showHeaderRow ? 23 : 0;
  const footerOverhead = showFooterRow ? 22 : 0;
  const availableBodyHeight = Math.max(15, currentHeight - 2 - verticalPadding - headerOverhead - footerOverhead);

  const maxItems = isSingleRow
    ? (sortedItems.length > 0 ? 1 : 0)
    : sortedItems.length > 0
      ? Math.max(1, Math.floor(availableBodyHeight / checklistRowPitch))
      : 0;
  const visibleItems = sortedItems.slice(0, maxItems);
  const usedByItems = visibleItems.length * checklistRowPitch;
  const remainingForBody = availableBodyHeight - usedByItems;
  const maxLines = !memo.body
    ? 0
    : isSingleRow
      ? (visibleItems.length === 0 ? 1 : 0)
      : visibleItems.length > 0
        ? Math.floor(remainingForBody / bodyLineHeight)
        : Math.max(1, Math.floor(availableBodyHeight / bodyLineHeight));

  const longPressHandler = editMode === null && onLongPress
    ? () => {
        hapticMedium();
        onLongPress();
      }
    : undefined;
  const longPressDelay = 450;

  function handlePinToggle() {
    if (!onTogglePin) return;
    hapticLight();
    onTogglePin();
  }

  const cardTapAction = showPinChip ? handlePinToggle : showDeleteChip ? onDelete : onOpen;

  const starButtonNode = canShowStar ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={memo.pinned ? `${memo.title || '메모'} 홈 표시 해제` : `${memo.title || '메모'} 홈에 표시`}
      accessibilityState={{ selected: memo.pinned }}
      hitSlop={isSingleRow ? { top: 6, bottom: 6, left: 4, right: 4 } : { top: 6, bottom: 8, left: 10, right: 8 }}
      onPress={handlePinToggle}
      style={({ pressed }) => [
        isSingleRow ? styles.starInlineButton : styles.starFooterButton,
        pressed && ui.pressed,
      ]}
    >
      <Star
        size={14}
        color={memo.pinned ? '#D8A71E' : '#C8BFC3'}
        fill={memo.pinned ? '#F0C825' : 'none'}
        strokeWidth={1.8}
      />
    </Pressable>
  ) : null;

  const editChipNode = showPinChip ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={memo.pinned ? '홈 즐겨찾기 해제' : '홈 즐겨찾기 추가'}
      onPress={handlePinToggle}
      style={[styles.editChip, memo.pinned && styles.editChipActive]}
    >
      <Star size={12} color={memo.pinned ? '#C99600' : colors.muted} fill={memo.pinned ? '#F0C825' : 'none'} strokeWidth={1.8} />
      <Text style={styles.editChipText}>{memo.pinned ? '홈 표시 중' : '홈에 고정'}</Text>
    </Pressable>
  ) : showDeleteChip ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isHome ? `${memo.title || '메모'} 위젯 숨기기` : `${memo.title || '메모'} 삭제`}
      onPress={onDelete}
      style={[styles.editChip, styles.editChipDanger]}
    >
      <Trash2 size={12} color={colors.danger} strokeWidth={1.8} />
      <Text style={[styles.editChipText, styles.editChipDangerText]}>
        {isHome ? '제거' : '삭제'}
      </Text>
    </Pressable>
  ) : null;

  const inlineControlNode = showInlineControl ? (starButtonNode ?? editChipNode) : null;

  return (
    <View style={styles.cardOuter} collapsable={false}>
      <View
        collapsable={false}
        style={[
          styles.card,
          showFooterRow && styles.cardWithFooter,
          { backgroundColor: memo.background || colors.white, height: currentHeight },
          isSingleRow && styles.cardCompact,
          editMode && styles.cardEditing,
          liveHeight !== null && styles.cardResizing,
        ]}
      >
        <View
          collapsable={false}
          pointerEvents={editMode === 'resize' || editMode === 'reorder' ? 'none' : undefined}
          style={[styles.cardInner, isSingleRow && styles.cardInnerCompact]}
        >
          {longPressHandler && (
            <Pressable
              accessible={false}
              onLongPress={longPressHandler}
              delayLongPress={longPressDelay}
              style={StyleSheet.absoluteFill}
            />
          )}

          {showHeaderRow && (
            <View style={styles.cardHeader}>
              {hasTitle ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${memo.title} 메모 열기`}
                  onPress={cardTapAction}
                  onLongPress={longPressHandler}
                  delayLongPress={longPressDelay}
                  style={({ pressed }) => [styles.cardTitleTarget, pressed && ui.pressed]}
                >
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[isHome ? styles.cardTitleHome : styles.cardTitleBoard, { color: titleColor }]}
                  >
                    {memo.title}
                  </Text>
                </Pressable>
              ) : (
                <View style={ui.grow} />
              )}

              {inlineControlNode}

              {isHome && onOpenBoard && !editMode && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="메모 전체 보기"
                  onPress={onOpenBoard}
                  style={({ pressed }) => [styles.cardHeaderAction, pressed && ui.pressed]}
                >
                  <List size={13} color={colors.muted} strokeWidth={1.8} />
                </Pressable>
              )}

              {canCollapse && !editMode && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={collapsed ? `${memo.title} 메모 펼치기` : `${memo.title} 메모 접기`}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  onPress={onToggleCollapse}
                  style={({ pressed }) => [styles.cardHeaderAction, pressed && ui.pressed]}
                >
                  {collapsed
                    ? <ChevronLeft size={15} color={colors.muted} strokeWidth={1.8} />
                    : <ChevronDown size={15} color={colors.muted} strokeWidth={1.8} />}
                </Pressable>
              )}
            </View>
          )}

          {!collapsed && !(isCompact && hasTitle) && (
            <View style={isSingleRow ? styles.compactBodyRow : styles.cardBody}>
              <View style={isSingleRow ? styles.compactBodyContent : styles.bodyFlow}>
                {visibleItems.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={item.text}
                    accessibilityState={{ checked: item.done }}
                    onPress={() => {
                      if (editMode) {
                        cardTapAction?.();
                        return;
                      }
                      hapticLight();
                      onToggleItem(item.id);
                    }}
                    onLongPress={longPressHandler}
                    delayLongPress={longPressDelay}
                    style={({ pressed }) => [styles.checkRow, pressed && ui.pressed]}
                  >
                    <View style={[styles.checkCircle, item.done && styles.checkCircleDone]}>
                      {item.done && <Check size={9.5} color={colors.completed} strokeWidth={2.5} />}
                    </View>
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={[styles.checkText, item.done && styles.checkTextDone]}
                    >
                      {item.text}
                    </Text>
                  </Pressable>
                ))}

                {maxLines >= 1 && !!memo.body && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${memo.title || '메모'} 내용 편집`}
                    onPress={cardTapAction}
                    onLongPress={longPressHandler}
                    delayLongPress={longPressDelay}
                    style={({ pressed }) => [styles.bodyTouch, pressed && ui.dim]}
                  >
                    <Text
                      numberOfLines={maxLines}
                      ellipsizeMode="tail"
                      style={[
                        styles.bodyText,
                        {
                          color: titleColor,
                          fontFamily: memo.bold ? fonts.strong : fonts.body,
                          fontSize: bodyFontSize,
                          lineHeight: bodyLineHeight,
                          fontStyle: memo.italic ? 'italic' : 'normal',
                          textDecorationLine: memo.underline ? 'underline' : 'none',
                        },
                      ]}
                    >
                      {memo.body.replace(/\n\s*\n+/g, '\n')}
                    </Text>
                  </Pressable>
                )}
              </View>

              {isSingleRow && !showHeaderRow && inlineControlNode}
            </View>
          )}

          {showFooterRow && (
            <View style={styles.cardFooter}>
              {memo.images.length > 0 ? (
                <View style={styles.imageMeta}>
                  <ImageIcon size={11} color={colors.muted} strokeWidth={1.8} />
                  <Text style={styles.imageMetaText}>사진 {memo.images.length}장</Text>
                </View>
              ) : (
                <View />
              )}
              {starButtonNode ?? editChipNode}
            </View>
          )}
        </View>

        {editMode === 'resize' && !collapsed && (
          <View pointerEvents="none" style={[styles.sizeBadge, liveHeight !== null && styles.sizeBadgeActive]}>
            <Text style={[styles.sizeBadgeText, liveHeight !== null && styles.sizeBadgeTextActive]}>
              {sizeLabels[previewSize]}
            </Text>
          </View>
        )}
      </View>

      {editMode === 'resize' && onResize && !collapsed && (
        <View
          testID={`resize-border-${memo.id}`}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${memo.title || '메모'} 하단 테두리 크기 조절`}
          {...resizePan.panHandlers}
          style={[styles.borderHandleZone, webResizeStyle]}
        >
          <View style={[styles.borderHandlePill, liveHeight !== null && styles.borderHandlePillActive]} />
        </View>
      )}
    </View>
  );
}

const webResizeStyle = Platform.OS === 'web'
  ? ({ touchAction: 'none', userSelect: 'none', cursor: 'ns-resize' } as unknown as ViewStyle)
  : undefined;

const styles = StyleSheet.create({
  cardOuter: {
    position: 'relative',
  },
  cardInner: {
    flex: 1,
    gap: 2,
    position: 'relative',
  },
  cardInnerCompact: {
    justifyContent: 'center',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 8,
    overflow: 'hidden',
    boxShadow: '0px 1px 3px rgba(80, 54, 64, 0.08)',
  },
  cardWithFooter: {
    paddingTop: 8,
    paddingBottom: 5,
  },
  cardCompact: {
    paddingTop: 6,
    paddingBottom: 6,
    justifyContent: 'center',
  },
  cardEditing: {
    borderColor: colors.primary,
  },
  cardResizing: {
    borderColor: colors.primary,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 20,
  },
  cardTitleTarget: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    borderRadius: 6,
  },
  cardTitleHome: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    lineHeight: 17,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  cardTitleBoard: {
    fontFamily: fonts.strong,
    fontSize: 14,
    lineHeight: 19,
    letterSpacing: -0.25,
    color: colors.ink,
  },
  cardHeaderAction: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  bodyFlow: {
    flex: 1,
    gap: 1.5,
    overflow: 'hidden',
  },
  compactBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  compactBodyContent: {
    flex: 1,
    minWidth: 0,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 17,
    paddingVertical: 0.5,
    borderRadius: 4,
  },
  checkCircle: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 1.1,
    borderColor: '#B5ABB0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkCircleDone: {
    borderColor: colors.completed,
    backgroundColor: '#FFF5F6',
  },
  checkText: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.body,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: -0.15,
    color: colors.ink,
  },
  checkTextDone: {
    color: '#A59DA1',
    textDecorationLine: 'line-through',
  },
  bodyTouch: {
    paddingVertical: 0.5,
  },
  bodyText: {
    color: colors.ink,
    letterSpacing: -0.15,
  },
  cardFooter: {
    height: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexShrink: 0,
  },
  imageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  imageMetaText: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.muted,
  },
  starInlineButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  starFooterButton: {
    width: 26,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -4,
    flexShrink: 0,
  },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFFFFEE',
    flexShrink: 0,
  },
  editChipActive: {
    borderColor: '#E3B93B',
    backgroundColor: '#FFFDF0F2',
  },
  editChipDanger: {
    borderColor: '#F1C1C6',
    backgroundColor: '#FFF5F6F2',
  },
  editChipText: {
    fontFamily: fonts.strong,
    fontSize: 10,
    color: colors.ink,
    letterSpacing: -0.15,
  },
  editChipDangerText: {
    color: colors.danger,
  },
  sizeBadge: {
    position: 'absolute',
    right: 10,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 7,
    backgroundColor: '#FFE8F1',
  },
  sizeBadgeActive: {
    backgroundColor: colors.primary,
  },
  sizeBadgeText: {
    fontFamily: fonts.strong,
    fontSize: 10,
    color: colors.primary,
  },
  sizeBadgeTextActive: {
    color: colors.white,
  },
  borderHandleZone: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 30,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 5,
    zIndex: 20,
  },
  borderHandlePill: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  borderHandlePillActive: {
    width: 56,
    height: 5,
  },
});
