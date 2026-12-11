import { RefreshCw } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { hapticSelection } from './haptics';

const primaryColor = '#B32859';
const dragDeadZone = 10;
const triggerThreshold = 60;
const holdHeight = 56;
const maxPull = 112;

export type PullToRefreshRenderProps = {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollProps: {
    scrollEventThrottle: number;
    bounces: boolean;
    overScrollMode: 'never';
  };
};

const staticScrollProps = {
  scrollEventThrottle: 16,
  bounces: false,
  overScrollMode: 'never' as const,
};

function rubberBand(rawDy: number) {
  const effective = rawDy - dragDeadZone;
  if (effective <= 0) return 0;
  return maxPull * (1 - Math.exp(-effective / 135));
}

export function PullToRefresh({
  refreshing,
  onRefresh,
  enabled = true,
  children,
}: {
  refreshing: boolean;
  onRefresh?: () => void;
  enabled?: boolean;
  children: (props: PullToRefreshRenderProps) => ReactNode;
}) {
  const [reduced, setReduced] = useState(() =>
    Platform.OS === 'web' && globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  );
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub?.remove();
  }, []);
  const pullY = useRef(new Animated.Value(0)).current;
  const scrollOffsetY = useRef(0);
  const thresholdCrossed = useRef(false);
  const [pulling, setPulling] = useState(false);

  const stateRef = useRef({ enabled: enabled && Boolean(onRefresh), refreshing, onRefresh, reduced });
  stateRef.current = { enabled: enabled && Boolean(onRefresh), refreshing, onRefresh, reduced };

  useEffect(() => {
    if (refreshing) {
      if (reduced) {
        pullY.setValue(holdHeight);
      } else {
        Animated.spring(pullY, {
          toValue: holdHeight,
          speed: 18,
          bounciness: 2,
          useNativeDriver: true,
        }).start();
      }
    } else {
      if (reduced) {
        pullY.setValue(0);
      } else {
        Animated.spring(pullY, {
          toValue: 0,
          speed: 16,
          bounciness: 1,
          useNativeDriver: true,
        }).start();
      }
    }
  }, [refreshing, reduced, pullY]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) => {
          const { enabled: active, refreshing: busy } = stateRef.current;
          return (
            active &&
            !busy &&
            numberActiveTouches === 1 &&
            scrollOffsetY.current <= 1 &&
            dy > 10 &&
            dy > Math.abs(dx) * 1.5
          );
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          pullY.stopAnimation();
          thresholdCrossed.current = false;
          setPulling(true);
        },
        onPanResponderMove: (_, { dy }) => {
          const next = rubberBand(dy);
          pullY.setValue(next);
          if (next >= triggerThreshold && !thresholdCrossed.current) {
            thresholdCrossed.current = true;
            hapticSelection();
          } else if (next < triggerThreshold && thresholdCrossed.current) {
            thresholdCrossed.current = false;
          }
        },
        onPanResponderRelease: (_, { dy }) => {
          setPulling(false);
          const next = rubberBand(dy);
          const { onRefresh: trigger, reduced: reduceMotion } = stateRef.current;
          if (next >= triggerThreshold && trigger) {
            if (reduceMotion) {
              pullY.setValue(holdHeight);
            } else {
              Animated.spring(pullY, {
                toValue: holdHeight,
                tension: 95,
                friction: 13,
                useNativeDriver: true,
              }).start();
            }
            trigger();
            return;
          }
          if (reduceMotion) {
            pullY.setValue(0);
          } else {
            Animated.timing(pullY, {
              toValue: 0,
              duration: 210,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          setPulling(false);
          thresholdCrossed.current = false;
          if (stateRef.current.reduced) {
            pullY.setValue(0);
          } else {
            Animated.timing(pullY, {
              toValue: 0,
              duration: 180,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }).start();
          }
        },
      }),
    [pullY],
  );

  const handleScroll = useMemo(
    () => (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffsetY.current = event.nativeEvent.contentOffset.y;
    },
    [],
  );

  const loaderOpacity = pullY.interpolate({
    inputRange: [0, 14, holdHeight],
    outputRange: [0, 0.55, 1],
    extrapolate: 'clamp',
  });
  const loaderScale = pullY.interpolate({
    inputRange: [0, triggerThreshold, maxPull],
    outputRange: [0.68, 1, 1.08],
    extrapolate: 'clamp',
  });
  const loaderTranslateY = pullY.interpolate({
    inputRange: [0, holdHeight, maxPull],
    outputRange: [-18, 0, 14],
    extrapolate: 'clamp',
  });
  const iconRotate = pullY.interpolate({
    inputRange: [0, triggerThreshold, maxPull],
    outputRange: ['0deg', '220deg', '320deg'],
    extrapolate: 'clamp',
  });

  const showIndicator = pulling || refreshing;

  return (
    <View style={styles.root} {...pan.panHandlers}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.indicatorWrap,
          {
            opacity: loaderOpacity,
            transform: [{ translateY: loaderTranslateY }, { scale: loaderScale }],
          },
        ]}
      >
        <View style={styles.indicatorBadge}>
          {refreshing ? (
            <ActivityIndicator size="small" color={primaryColor} />
          ) : showIndicator ? (
            <Animated.View style={{ transform: [{ rotate: iconRotate }] }}>
              <RefreshCw size={16} color={primaryColor} strokeWidth={2.2} />
            </Animated.View>
          ) : null}
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={pulling ? 'none' : 'auto'}
        style={[styles.content, { transform: [{ translateY: pullY }] }]}
      >
        {children({ onScroll: handleScroll, scrollProps: staticScrollProps })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  indicatorWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: holdHeight,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  indicatorBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3D6E2',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 6px rgba(179, 40, 89, 0.14)',
    elevation: 2,
  },
  content: {
    flex: 1,
    minHeight: 0,
  },
});
