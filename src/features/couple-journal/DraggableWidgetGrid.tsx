import { GripHorizontal } from 'lucide-react-native';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, View, type LayoutRectangle, type ViewStyle } from 'react-native';
import { colors, fonts } from '../../shared/ui/ui';
import type { MemoNote } from './coupleJournal';

type RectMap = Record<string, LayoutRectangle>;

export function DraggableWidgetGrid({
  items,
  twoColumns,
  renderCard,
  onDrop,
  onDragStateChange,
}: {
  items: MemoNote[];
  twoColumns: boolean;
  renderCard: (memo: MemoNote, isDragging: boolean) => ReactNode;
  onDrop: (draggedId: string, targetId: string) => void;
  onDragStateChange?: (dragging: boolean) => void;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const rects = useRef<RectMap>({});
  const hoverRef = useRef<string | null>(null);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;
  const onDragStateRef = useRef(onDragStateChange);
  onDragStateRef.current = onDragStateChange;

  const gap = 10;
  const cardWidth = twoColumns && containerWidth > 0 ? Math.floor((containerWidth - gap) / 2) : undefined;

  function findDropTarget(id: string, dx: number, dy: number): string | null {
    const origin = rects.current[id];
    if (!origin) return null;
    const cx = origin.x + origin.width / 2 + dx;
    const cy = origin.y + origin.height / 2 + dy;
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const [otherId, rect] of Object.entries(rects.current)) {
      if (otherId === id) continue;
      const inside = cx >= rect.x - 10 && cx <= rect.x + rect.width + 10 && cy >= rect.y - 10 && cy <= rect.y + rect.height + 10;
      const ocx = rect.x + rect.width / 2;
      const ocy = rect.y + rect.height / 2;
      const dist = Math.hypot(cx - ocx, cy - ocy);
      if (inside && dist < bestDist) {
        bestDist = dist;
        bestId = otherId;
      }
    }
    return bestId;
  }

  return (
    <View
      style={styles.grid}
      onLayout={({ nativeEvent }) => setContainerWidth(nativeEvent.layout.width)}
    >
      {items.map((memo) => (
        <DraggableItem
          key={memo.id}
          memo={memo}
          width={cardWidth}
          fullWidth={!twoColumns}
          isDragging={draggingId === memo.id}
          isDropTarget={hoverId === memo.id && draggingId !== memo.id}
          onMeasure={(layout) => { rects.current[memo.id] = layout; }}
          onStart={() => {
            setDraggingId(memo.id);
            hoverRef.current = null;
            setHoverId(null);
            onDragStateRef.current?.(true);
          }}
          onMove={(dx, dy) => {
            const target = findDropTarget(memo.id, dx, dy);
            if (target !== hoverRef.current) {
              hoverRef.current = target;
              setHoverId(target);
            }
          }}
          onEnd={() => {
            const target = hoverRef.current;
            setDraggingId(null);
            setHoverId(null);
            hoverRef.current = null;
            onDragStateRef.current?.(false);
            if (target && target !== memo.id) onDropRef.current(memo.id, target);
          }}
        >
          {renderCard(memo, draggingId === memo.id)}
        </DraggableItem>
      ))}
    </View>
  );
}

function DraggableItem({
  memo,
  width,
  fullWidth,
  isDragging,
  isDropTarget,
  onMeasure,
  onStart,
  onMove,
  onEnd,
  children,
}: {
  memo: MemoNote;
  width?: number;
  fullWidth: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onMeasure: (layout: LayoutRectangle) => void;
  onStart: () => void;
  onMove: (dx: number, dy: number) => void;
  onEnd: () => void;
  children: ReactNode;
}) {
  const translate = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const scale = useRef(new Animated.Value(1)).current;
  const callbacks = useRef({ onStart, onMove, onEnd });
  callbacks.current = { onStart, onMove, onEnd };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 2 || Math.abs(dy) > 2,
        onPanResponderGrant: () => {
          callbacks.current.onStart();
          Animated.spring(scale, { toValue: 1.03, speed: 30, bounciness: 0, useNativeDriver: Platform.OS !== 'web' }).start();
        },
        onPanResponderMove: (_, { dx, dy }) => {
          translate.setValue({ x: dx, y: dy });
          callbacks.current.onMove(dx, dy);
        },
        onPanResponderRelease: () => {
          translate.setValue({ x: 0, y: 0 });
          scale.setValue(1);
          callbacks.current.onEnd();
        },
        onPanResponderTerminate: () => {
          translate.setValue({ x: 0, y: 0 });
          scale.setValue(1);
          callbacks.current.onEnd();
        },
      }),
    [scale, translate],
  );

  return (
    <Animated.View
      testID={`draggable-memo-${memo.id}`}
      onLayout={({ nativeEvent }) => onMeasure(nativeEvent.layout)}
      style={[
        styles.itemWrap,
        fullWidth ? styles.fullWidth : width ? { width } : styles.halfFallback,
        isDropTarget && styles.dropTarget,
        isDragging && styles.dragging,
        { transform: [...translate.getTranslateTransform(), { scale }] },
      ]}
      {...pan.panHandlers}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${memo.title || '제목 없는 메모'} 드래그하여 순서 변경`}
        style={[styles.gripBar, webDragStyle]}
      >
        <GripHorizontal size={16} color={isDragging ? colors.primary : colors.muted} />
        <Text numberOfLines={1} style={[styles.gripText, isDragging && styles.gripTextActive]}>
          끌어서 이동
        </Text>
      </View>
      <View pointerEvents="none">{children}</View>
    </Animated.View>
  );
}

const webDragStyle = Platform.OS === 'web'
  ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle)
  : undefined;

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'flex-start',
  },
  itemWrap: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 4,
    zIndex: 1,
  },
  fullWidth: {
    width: '100%',
  },
  halfFallback: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  dragging: {
    zIndex: 40,
    borderColor: colors.primary,
    backgroundColor: '#FFFFFFF2',
    boxShadow: '0px 10px 24px rgba(179, 40, 89, 0.22)',
  },
  dropTarget: {
    borderColor: colors.primary,
    borderStyle: 'dashed',
    backgroundColor: '#FFF3F8',
  },
  gripBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: colors.softPink,
  },
  gripText: {
    fontFamily: fonts.strong,
    fontSize: 11,
    color: colors.subInk,
    letterSpacing: -0.15,
  },
  gripTextActive: {
    color: colors.primary,
  },
});
