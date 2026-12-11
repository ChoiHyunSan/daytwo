import { RefreshCw } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { hapticSelection } from './haptics';

const primaryColor = '#B32859';
const dragDeadZone = 10;
const triggerThreshold = 58;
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
  children: (props: PullToRefreshRenderProps) => ReactElement;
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
  const rootRef = useRef<View>(null);
  const scrollOffsetY = useRef(0);
  const pullingRef = useRef(false);
  const lastPullEndRef = useRef(0);
  const thresholdCrossed = useRef(false);
  const lastDyRef = useRef(0);
  const [pulling, setPulling] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = rootRef.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const blockClick = (event: MouseEvent) => {
      if (pullingRef.current || Date.now() - lastPullEndRef.current < 250) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    node.addEventListener('click', blockClick, true);
    return () => node.removeEventListener('click', blockClick, true);
  }, []);

  function releasePull() {
    lastPullEndRef.current = Date.now();
    setPulling(false);
  }

  const isActive = enabled && Boolean(onRefresh);
  const stateRef = useRef({ enabled: isActive, refreshing, onRefresh, reduced });
  stateRef.current = { enabled: isActive, refreshing, onRefresh, reduced };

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

  const nativeScroll = useMemo(() => Gesture.Native(), []);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .enabled(isActive)
        .activeOffsetY(dragDeadZone)
        .failOffsetY(-6)
        .failOffsetX([-14, 14])
        .simultaneousWithExternalGesture(nativeScroll)
        .onStart(() => {
          const { enabled: active, refreshing: busy } = stateRef.current;
          if (!active || busy || scrollOffsetY.current > 1) {
            pullingRef.current = false;
            return;
          }
          pullY.stopAnimation();
          pullingRef.current = true;
          thresholdCrossed.current = false;
          lastDyRef.current = 0;
          setPulling(true);
        })
        .onUpdate((event) => {
          if (!pullingRef.current) return;
          if (scrollOffsetY.current > 2) {
            pullingRef.current = false;
            releasePull();
            pullY.setValue(0);
            return;
          }
          lastDyRef.current = event.translationY;
          const next = rubberBand(event.translationY);
          pullY.setValue(next);
          if (next >= triggerThreshold && !thresholdCrossed.current) {
            thresholdCrossed.current = true;
            hapticSelection();
          } else if (next < triggerThreshold && thresholdCrossed.current) {
            thresholdCrossed.current = false;
          }
        })
        .onEnd((event) => {
          if (!pullingRef.current) return;
          pullingRef.current = false;
          releasePull();
          const next = rubberBand(Math.max(event.translationY, lastDyRef.current));
          const { onRefresh: trigger, reduced: reduceMotion } = stateRef.current;
          if (next >= triggerThreshold && trigger) {
            if (reduceMotion) {
              pullY.setValue(holdHeight);
            } else {
              Animated.spring(pullY, {
                toValue: holdHeight,
                speed: 18,
                bounciness: 2,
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
        })
        .onFinalize(() => {
          if (!pullingRef.current) return;
          pullingRef.current = false;
          thresholdCrossed.current = false;
          releasePull();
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
        }),
    [isActive, nativeScroll, pullY],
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
    <GestureDetector gesture={pan}>
      <View ref={rootRef} style={styles.root}>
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
          <GestureDetector gesture={nativeScroll}>
            {children({ onScroll: handleScroll, scrollProps: staticScrollProps })}
          </GestureDetector>
        </Animated.View>
      </View>
    </GestureDetector>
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
