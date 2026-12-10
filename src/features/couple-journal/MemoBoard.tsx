import {
  Check, ChevronDown, ChevronLeft, Image as ImageIcon,
  List, Maximize2, Pencil, Settings, Star, Trash2,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  symbolPalette, type MemoNote, type MemoOwner, type PersonIndex, type SymbolColors, type WidgetSize,
} from './coupleJournal';
import { DraggableWidgetGrid } from './DraggableWidgetGrid';
import { Button, colors, fonts, IconButton, Sheet, touchTarget, ui, useLayout } from '../../shared/ui/ui';

export type WidgetEditMode = 'reorder' | 'resize' | 'delete' | 'pin' | null;

const sizeLabels: Record<WidgetSize, string> = { sm: '작게', md: '보통', lg: '크게' };

export function MemoCard({
  memo,
  context,
  editMode = null,
  onOpen,
  onOpenBoard,
  onToggleItem,
  onToggleCollapse,
  onCycleSize,
  onDelete,
  onTogglePin,
}: {
  memo: MemoNote;
  context: 'home' | 'board';
  editMode?: WidgetEditMode;
  onOpen: () => void;
  onOpenBoard?: () => void;
  onToggleItem: (itemId: string) => void;
  onToggleCollapse?: () => void;
  onCycleSize?: () => void;
  onDelete?: () => void;
  onTogglePin?: () => void;
}) {
  const isHome = context === 'home';
  const collapsed = !isHome && Boolean(memo.collapsed);
  const maxItems = isHome ? (memo.size === 'sm' ? 3 : memo.size === 'lg' ? 8 : 5) : memo.items.length;
  const maxLines = isHome
    ? (memo.size === 'sm' ? 2 : memo.size === 'lg' ? 6 : 4)
    : (memo.size === 'sm' ? 2 : memo.size === 'lg' ? 8 : 5);
  const visibleItems = memo.items.slice(0, maxItems);
  const hiddenCount = memo.items.length - visibleItems.length;
  const bodyFontSize = Math.min(15, Math.max(12, (memo.fontSize ?? 15) - 2));

  return (
    <View style={[styles.card, { backgroundColor: memo.background }, editMode && styles.cardEditing]}>
      <View style={styles.cardHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={memo.title ? `${memo.title} 메모 열기` : '메모 열기'}
          onPress={onOpen}
          style={({ pressed }) => [styles.cardTitleTarget, pressed && ui.pressed]}
        >
          <Text numberOfLines={1} ellipsizeMode="tail" style={styles.cardTitle}>
            {memo.title || '제목 없는 메모'}
          </Text>
        </Pressable>
        {isHome && onOpenBoard && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="메모 전체 보기"
            onPress={onOpenBoard}
            style={({ pressed }) => [styles.cardHeaderAction, pressed && ui.pressed]}
          >
            <List size={15} color={colors.muted} />
          </Pressable>
        )}
        {!isHome && onToggleCollapse && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={collapsed ? '메모 펼치기' : '메모 접기'}
            onPress={onToggleCollapse}
            style={({ pressed }) => [styles.cardHeaderAction, pressed && ui.pressed]}
          >
            {collapsed
              ? <ChevronLeft size={16} color={colors.muted} />
              : <ChevronDown size={16} color={colors.muted} />}
          </Pressable>
        )}
      </View>

      {!collapsed && (
        <View style={styles.cardBody}>
          {visibleItems.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="checkbox"
              accessibilityLabel={item.text}
              accessibilityState={{ checked: item.done }}
              onPress={() => onToggleItem(item.id)}
              style={({ pressed }) => [styles.checkRow, pressed && ui.pressed]}
            >
              <View style={[styles.checkCircle, item.done && styles.checkCircleDone]}>
                {item.done && <Check size={11} color={colors.completed} strokeWidth={2.5} />}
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
          {hiddenCount > 0 && (
            <Text style={styles.moreCount}>+{hiddenCount}개 더보기</Text>
          )}

          {!!memo.body && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${memo.title || '메모'} 내용 편집`}
              onPress={onOpen}
              style={({ pressed }) => [styles.bodyTouch, pressed && ui.dim]}
            >
              <Text
                numberOfLines={maxLines}
                ellipsizeMode="tail"
                style={[
                  styles.bodyText,
                  {
                    fontFamily: memo.bold ? fonts.strong : fonts.body,
                    fontSize: bodyFontSize,
                    lineHeight: Math.round(bodyFontSize * 1.45),
                    fontStyle: memo.italic ? 'italic' : 'normal',
                    textDecorationLine: memo.underline ? 'underline' : 'none',
                  },
                ]}
              >
                {memo.body.replace(/\n\s*\n+/g, '\n')}
              </Text>
            </Pressable>
          )}

          {!!memo.images.length && (
            <View style={styles.imageMeta}>
              <ImageIcon size={13} color={colors.muted} />
              <Text style={styles.imageMetaText}>사진 {memo.images.length}장</Text>
            </View>
          )}
        </View>
      )}

      {!isHome && memo.pinned && !editMode && (
        <View pointerEvents="none" style={styles.starBadge}>
          <Star size={14} color="#D8A71E" fill="#F0C825" />
        </View>
      )}

      {editMode && editMode !== 'reorder' && (
        <View style={styles.editBar}>
          {editMode === 'resize' && onCycleSize && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`크기 변경 현재 ${sizeLabels[memo.size]}`}
              onPress={onCycleSize}
              style={styles.editChip}
            >
              <Maximize2 size={13} color={colors.primary} />
              <Text style={[styles.editChipText, styles.editChipPrimary]}>크기: {sizeLabels[memo.size]}</Text>
            </Pressable>
          )}
          {editMode === 'pin' && onTogglePin && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={memo.pinned ? '홈 즐겨찾기 해제' : '홈 즐겨찾기 추가'}
              onPress={onTogglePin}
              style={[styles.editChip, memo.pinned && styles.editChipActive]}
            >
              <Star size={13} color={memo.pinned ? '#C99600' : colors.muted} fill={memo.pinned ? '#F0C825' : 'none'} />
              <Text style={styles.editChipText}>{memo.pinned ? '홈 표시 중' : '홈에 고정'}</Text>
            </Pressable>
          )}
          {editMode === 'delete' && onDelete && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isHome ? `${memo.title || '메모'} 위젯 숨기기` : `${memo.title || '메모'} 삭제`}
              onPress={onDelete}
              style={[styles.editChip, styles.editChipDanger]}
            >
              <Trash2 size={13} color={colors.danger} />
              <Text style={[styles.editChipText, styles.editChipDangerText]}>
                {isHome ? '홈에서 제거' : '삭제'}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

export function MemoBoard({
  memos,
  active,
  symbolColors,
  scope,
  setScope,
  onOpenMemo,
  onCreateMemo,
  onToggleItem,
  onToggleCollapse,
  onDropReorder,
  onCycleSize,
  onTogglePin,
  onDeleteMemo,
  close,
}: {
  memos: MemoNote[];
  active: PersonIndex;
  symbolColors: SymbolColors;
  scope: 'mine' | 'together';
  setScope: (scope: 'mine' | 'together') => void;
  onOpenMemo: (memo: MemoNote) => void;
  onCreateMemo: (owner: MemoOwner) => void;
  onToggleItem: (memoId: string, itemId: string) => void;
  onToggleCollapse: (memoId: string) => void;
  onDropReorder: (draggedId: string, targetId: string, ownerFilter: MemoOwner) => void;
  onCycleSize: (memoId: string) => void;
  onTogglePin: (memoId: string) => void;
  onDeleteMemo: (memoId: string) => void;
  close: () => void;
}) {
  const { width } = useLayout();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editMode, setEditMode] = useState<WidgetEditMode>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<MemoNote>();

  const targetOwner: MemoOwner = scope === 'mine' ? active : 2;
  const filtered = [...memos]
    .filter((memo) => memo.owner === targetOwner)
    .sort((a, b) => a.order - b.order);
  const twoColumns = width >= 340;
  const leftColumn = twoColumns ? filtered.filter((_, index) => index % 2 === 0) : filtered;
  const rightColumn = twoColumns ? filtered.filter((_, index) => index % 2 === 1) : [];

  const editModeTitles: Record<Exclude<WidgetEditMode, null>, string> = {
    reorder: '위젯을 끌어 원하는 위치에 놓으세요',
    resize: '위젯 크기를 조절하고 있어요',
    delete: '삭제할 위젯을 선택하세요',
    pin: '홈 화면에 표시할 위젯을 선택하세요',
  };

  function selectMenuMode(next: Exclude<WidgetEditMode, null>) {
    setMenuOpen(false);
    setEditMode((current) => (current === next ? null : next));
  }

  function renderCard(memo: MemoNote) {
    return (
      <MemoCard
        key={memo.id}
        memo={memo}
        context="board"
        editMode={editMode}
        onOpen={() => onOpenMemo(memo)}
        onToggleItem={(itemId) => onToggleItem(memo.id, itemId)}
        onToggleCollapse={() => onToggleCollapse(memo.id)}
        onCycleSize={() => onCycleSize(memo.id)}
        onTogglePin={() => onTogglePin(memo.id)}
        onDelete={() => setConfirmDelete(memo)}
      />
    );
  }

  return (
    <Sheet
      title="메모"
      fullHeight
      plainHeader
      scrollEnabled={!dragging}
      close={close}
      headerRight={
        <IconButton
          label="메모 위젯 설정"
          icon={Settings}
          onPress={() => setMenuOpen((prev) => !prev)}
        />
      }
      footer={
        <View style={styles.boardFooter}>
          {editMode ? (
            <Button title="편집 완료" onPress={() => setEditMode(null)} />
          ) : (
            <Button
              title="메모 추가"
              icon={Pencil}
              onPress={() => onCreateMemo(targetOwner)}
            />
          )}
        </View>
      }
    >
      <View style={styles.categoryRow}>
        <Text style={styles.categoryHeading}>카테고리</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: scope === 'mine' }}
          onPress={() => setScope('mine')}
          style={[styles.categoryChip, scope === 'mine' && styles.categoryChipActive]}
        >
          <View style={[styles.dot, { backgroundColor: symbolPalette[symbolColors[active]]?.fill }]} />
          <Text style={[styles.categoryText, scope === 'mine' && styles.categoryTextActive]}>나</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: scope === 'together' }}
          onPress={() => setScope('together')}
          style={[styles.categoryChip, scope === 'together' && styles.categoryChipActive]}
        >
          <View style={[styles.dot, { backgroundColor: symbolPalette[symbolColors[2]]?.fill }]} />
          <Text style={[styles.categoryText, scope === 'together' && styles.categoryTextActive]}>함께</Text>
        </Pressable>
      </View>

      {menuOpen && (
        <View style={styles.popoverMenu}>
          <Text style={styles.popoverTitle}>정렬</Text>
          <MenuOption
            title="순서 변경"
            detail="위젯 순서를 바꿔보세요."
            active={editMode === 'reorder'}
            onPress={() => selectMenuMode('reorder')}
          />
          <MenuOption
            title="크기 변경"
            detail="위젯 크기를 조절해요."
            active={editMode === 'resize'}
            onPress={() => selectMenuMode('resize')}
          />
          <MenuOption
            title="위젯 삭제"
            detail="원하지 않는 위젯을 삭제하세요."
            active={editMode === 'delete'}
            onPress={() => selectMenuMode('delete')}
          />
          <MenuOption
            title="홈탭 즐겨찾기"
            detail="홈 화면에서 바로 확인해요."
            active={editMode === 'pin'}
            onPress={() => selectMenuMode('pin')}
          />
        </View>
      )}

      {editMode && (
        <View style={styles.editBanner}>
          <Text style={[ui.label, ui.grow]}>{editModeTitles[editMode]}</Text>
          <Pressable accessibilityRole="button" onPress={() => setEditMode(null)} style={styles.donePill}>
            <Text style={styles.donePillText}>완료</Text>
          </Pressable>
        </View>
      )}

      {confirmDelete && (
        <View style={styles.deleteConfirm}>
          <Text style={ui.label} numberOfLines={1} ellipsizeMode="tail">
            ‘{confirmDelete.title || '제목 없는 메모'}’를 삭제할까요?
          </Text>
          <View style={styles.deleteConfirmActions}>
            <Button title="취소" variant="outline" onPress={() => setConfirmDelete(undefined)} />
            <Button
              title="삭제"
              variant="danger"
              onPress={() => {
                onDeleteMemo(confirmDelete.id);
                setConfirmDelete(undefined);
              }}
            />
          </View>
        </View>
      )}

      {filtered.length === 0 ? (
        <View style={styles.emptyBoard}>
          <Text style={ui.muted}>아직 등록된 메모가 없어요.</Text>
          <Button title="첫 메모 작성하기" icon={Pencil} onPress={() => onCreateMemo(targetOwner)} />
        </View>
      ) : editMode === 'reorder' ? (
        <DraggableWidgetGrid
          items={filtered}
          twoColumns={twoColumns}
          renderCard={(memo) => renderCard(memo)}
          onDrop={(draggedId, targetId) => onDropReorder(draggedId, targetId, targetOwner)}
          onDragStateChange={setDragging}
        />
      ) : twoColumns ? (
        <View style={styles.masonry}>
          <View style={styles.column}>{leftColumn.map(renderCard)}</View>
          <View style={styles.column}>{rightColumn.map(renderCard)}</View>
        </View>
      ) : (
        <View style={styles.column}>{filtered.map(renderCard)}</View>
      )}
    </Sheet>
  );
}

export function MenuOption({
  title, detail, active = false, onPress,
}: {
  title: string; detail: string; active?: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, active && styles.menuRowActive, pressed && ui.pressed]}
    >
      <View style={ui.grow}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.menuTitle, active && styles.menuTitleActive]}>
          {title}
        </Text>
        <Text numberOfLines={1} ellipsizeMode="tail" style={styles.menuDetail}>
          {detail}
        </Text>
      </View>
      {active && <Check size={16} color={colors.primary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 6,
    boxShadow: '0px 1px 3px rgba(80, 54, 64, 0.08)',
  },
  cardEditing: {
    borderColor: colors.primary,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 28,
  },
  cardTitleTarget: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    paddingVertical: 2,
    borderRadius: 6,
  },
  cardTitle: {
    fontFamily: fonts.strong,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  cardHeaderAction: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    gap: 4,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 28,
    paddingVertical: 2,
    borderRadius: 6,
  },
  checkCircle: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.2,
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
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.15,
    color: colors.ink,
  },
  checkTextDone: {
    color: '#A59DA1',
    textDecorationLine: 'line-through',
  },
  moreCount: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  bodyTouch: {
    paddingVertical: 2,
  },
  bodyText: {
    color: colors.ink,
    letterSpacing: -0.15,
  },
  imageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  imageMetaText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.muted,
  },
  starBadge: {
    position: 'absolute',
    right: 10,
    bottom: 8,
  },
  editBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: 8,
    marginTop: 4,
  },
  editRow: {
    flexDirection: 'row',
    gap: 6,
  },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    flex: 1,
  },
  editChipActive: {
    borderColor: '#E3B93B',
    backgroundColor: '#FFFDF0',
  },
  editChipPrimary: {
    color: colors.primary,
  },
  editChipDanger: {
    borderColor: '#F1C1C6',
    backgroundColor: '#FFF5F6',
  },
  editChipText: {
    fontFamily: fonts.strong,
    fontSize: 12,
    color: colors.ink,
    letterSpacing: -0.15,
  },
  editChipDangerText: {
    color: colors.danger,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryHeading: {
    fontFamily: fonts.strong,
    fontSize: 13,
    color: '#B75E7D',
    marginRight: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  categoryChipActive: {
    borderColor: colors.primary,
    backgroundColor: '#FFF3F8',
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#00000022',
  },
  categoryText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    color: '#B38C9D',
  },
  categoryTextActive: {
    color: colors.primary,
  },
  popoverMenu: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 2,
    boxShadow: '0px 4px 14px rgba(80, 54, 64, 0.12)',
  },
  popoverTitle: {
    fontFamily: fonts.strong,
    fontSize: 12,
    color: colors.muted,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: touchTarget,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  menuRowActive: {
    backgroundColor: colors.softPink,
  },
  menuTitle: {
    fontFamily: fonts.strong,
    fontSize: 14,
    color: colors.ink,
    letterSpacing: -0.2,
  },
  menuTitleActive: {
    color: colors.primary,
  },
  menuDetail: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  editBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.softPink,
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
  deleteConfirm: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0C0C6',
    backgroundColor: '#FFF7F8',
    gap: 10,
  },
  deleteConfirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  masonry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  column: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  emptyBoard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 42,
    gap: 12,
  },
  boardFooter: {
    gap: 6,
  },
});
