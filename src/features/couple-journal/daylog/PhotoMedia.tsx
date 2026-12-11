import { VideoView, useVideoPlayer } from 'expo-video';
import { Frown, ImagePlus, Meh, Smile, X } from 'lucide-react-native';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Image, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { isDemo } from '../../../config/appVariant';
import { localSource, releaseSource } from '../../../services/media/media';
import type { Mood } from '../../../shared/domain/model';
import { colors, touchTarget, ui } from '../../../shared/ui/ui';
import { coupleDemoMedia } from '../coupleDemoMedia';

const moods = [
  ['happy', '좋아요', Smile],
  ['okay', '보통이에요', Meh],
  ['disappointed', '아쉬워요', Frown],
] as const;

export function MoodChoices({
  value,
  onChange,
  compact = false,
}: {
  value?: Mood;
  onChange: (mood?: Mood) => void;
  compact?: boolean;
}) {
  return (
    <View style={[styles.centerActions, compact && styles.compactMoodRow]}>
      {moods.map(([mood, label, Icon]) => (
        <Pressable
          key={mood}
          accessibilityRole="button"
          accessibilityLabel={label}
          aria-pressed={mood === value}
          accessibilityState={{ selected: mood === value }}
          onPress={() => onChange(mood === value ? undefined : mood)}
          style={({ pressed }) => [styles.mood, compact && styles.compactMood, pressed && ui.pressed]}
        >
          <View style={[styles.moodFace, !compact && mood === value && styles.moodSelected]}>
            <Icon size={compact ? 20 : 25} color={mood === value ? colors.completed : colors.muted} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function Movie({ uri }: { uri: string }) {
  return <VideoView style={StyleSheet.absoluteFill} player={useVideoPlayer(uri)} nativeControls />;
}

export const PhotoMedia = memo(function PhotoMedia({
  id,
  mime,
  view = false,
  portrait = false,
  frame3x4 = false,
  fill = false,
}: {
  id?: string;
  mime?: string;
  view?: boolean;
  portrait?: boolean;
  frame3x4?: boolean;
  fill?: boolean;
}) {
  const [source, setSource] = useState<{ id: string; uri: string }>();
  const [failed, setFailed] = useState(false);
  const video = mime?.startsWith('video/');
  const sample = isDemo && id ? coupleDemoMedia[id] : undefined;
  useEffect(() => {
    setFailed(false);
    if (!id || !mime || sample || (video && !view)) return;
    let alive = true;
    let opened: string | undefined;
    void localSource(id, mime)
      .then((uri) => {
        if (!alive) releaseSource(uri);
        else {
          opened = uri;
          setSource({ id, uri });
        }
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      if (opened) releaseSource(opened);
    };
  }, [id, mime, sample, video, view]);
  const uri = source?.id === id ? source?.uri : undefined;
  return (
    <View style={[styles.media, portrait && styles.mediaPortrait, frame3x4 && styles.mediaFrame3x4]}>
      {(uri || sample) && !failed && (uri && video && view ? (
        <Movie uri={uri} />
      ) : (
        <Image
          source={sample ?? { uri }}
          accessibilityLabel="기록 사진"
          resizeMode={(view && !fill) || frame3x4 ? 'contain' : 'cover'}
          fadeDuration={0}
          style={styles.image}
          onError={() => setFailed(true)}
        />
      ))}
      {((!uri && !sample) || failed) && <ImagePlus size={24} color={colors.muted} />}
    </View>
  );
});

function FullscreenPhotoViewer({
  id,
  mime,
  onClose,
}: {
  id: string;
  mime?: string;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const stateRef = useRef({ scale: 1, tx: 0, ty: 0, startScale: 1, startTx: 0, startTy: 0 });
  const useNative = Platform.OS !== 'web';

  function animateTo(nextScale: number, nextTx = 0, nextTy = 0) {
    stateRef.current.scale = nextScale;
    stateRef.current.tx = nextTx;
    stateRef.current.ty = nextTy;
    Animated.parallel([
      Animated.spring(scale, { toValue: nextScale, speed: 24, bounciness: 0, useNativeDriver: useNative }),
      Animated.spring(tx, { toValue: nextTx, speed: 24, bounciness: 0, useNativeDriver: useNative }),
      Animated.spring(ty, { toValue: nextTy, speed: 24, bounciness: 0, useNativeDriver: useNative }),
    ]).start();
  }

  const gesture = useMemo(() => {
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onBegin(() => {
        stateRef.current.startScale = stateRef.current.scale;
      })
      .onUpdate((event) => {
        const next = Math.max(1, Math.min(4, stateRef.current.startScale * event.scale));
        stateRef.current.scale = next;
        scale.setValue(next);
      })
      .onEnd(() => {
        if (stateRef.current.scale <= 1.05) animateTo(1, 0, 0);
      });

    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(6)
      .onBegin(() => {
        stateRef.current.startTx = stateRef.current.tx;
        stateRef.current.startTy = stateRef.current.ty;
      })
      .onUpdate((event) => {
        if (stateRef.current.scale <= 1.02) return;
        const maxX = (width * (stateRef.current.scale - 1)) / 2;
        const maxY = (height * 0.45 * (stateRef.current.scale - 1)) / 2;
        const nextX = Math.max(-maxX, Math.min(maxX, stateRef.current.startTx + event.translationX));
        const nextY = Math.max(-maxY, Math.min(maxY, stateRef.current.startTy + event.translationY));
        stateRef.current.tx = nextX;
        stateRef.current.ty = nextY;
        tx.setValue(nextX);
        ty.setValue(nextY);
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDelay(260)
      .runOnJS(true)
      .onEnd(() => {
        if (stateRef.current.scale > 1.2) animateTo(1, 0, 0);
        else animateTo(2.4, 0, 0);
      });

    return Gesture.Simultaneous(pinch, pan, doubleTap);
  }, [width, height, scale, tx, ty]);

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.lightboxRoot}>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <GestureDetector gesture={gesture}>
          <Animated.View
            style={[
              styles.lightboxStage,
              { width, height: height * 0.82 },
              { transform: [{ translateX: tx }, { translateY: ty }, { scale }] },
            ]}
          >
            <PhotoMedia id={id} mime={mime} view />
          </Animated.View>
        </GestureDetector>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="사진 확대 닫기"
          onPress={onClose}
          style={styles.lightboxClose}
        >
          <X size={22} color={colors.white} strokeWidth={2.2} />
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

export const ZoomablePhoto = memo(function ZoomablePhoto({
  id,
  mime,
  view = true,
  portrait = false,
  frame3x4 = true,
  fill = false,
}: {
  id: string;
  mime?: string;
  view?: boolean;
  portrait?: boolean;
  frame3x4?: boolean;
  fill?: boolean;
}) {
  const isVideo = Boolean(mime?.startsWith('video/'));
  const [zooming, setZooming] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const sizeRef = useRef({ width: 320, height: 400 });
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const useNative = Platform.OS !== 'web';

  const gesture = useMemo(() => {
    // Instagram-style in-feed 2-finger pinch zoom (springs back on release; never blocks 1-finger scroll)
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onBegin(() => {
        setZooming(true);
      })
      .onUpdate((event) => {
        const clamped = Math.max(1, Math.min(3.5, event.scale));
        scale.setValue(clamped);
        const cx = sizeRef.current.width / 2;
        const cy = sizeRef.current.height / 2;
        const factor = (clamped - 1) / clamped;
        tx.setValue((cx - event.focalX) * factor);
        ty.setValue((cy - event.focalY) * factor);
      })
      .onFinalize(() => {
        Animated.parallel([
          Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 0, useNativeDriver: useNative }),
          Animated.spring(tx, { toValue: 0, speed: 24, bounciness: 0, useNativeDriver: useNative }),
          Animated.spring(ty, { toValue: 0, speed: 24, bounciness: 0, useNativeDriver: useNative }),
        ]).start(() => setZooming(false));
      });

    // Double-tap opens full-screen zoomable viewer (works seamlessly on mobile & web)
    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDelay(260)
      .runOnJS(true)
      .onEnd(() => {
        setLightboxOpen(true);
      });

    return Gesture.Exclusive(pinch, doubleTap);
  }, [scale, tx, ty, useNative]);

  if (isVideo) {
    return <PhotoMedia id={id} mime={mime} view={view} portrait={portrait} frame3x4={frame3x4} fill={fill} />;
  }

  return (
    <View
      style={zooming ? styles.zoomElevated : undefined}
      onLayout={({ nativeEvent }) => {
        sizeRef.current = { width: nativeEvent.layout.width, height: nativeEvent.layout.height };
      }}
    >
      <GestureDetector gesture={gesture}>
        <Animated.View style={{ transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
          <PhotoMedia id={id} mime={mime} view={view} portrait={portrait} frame3x4={frame3x4} fill={fill} />
        </Animated.View>
      </GestureDetector>
      {lightboxOpen && (
        <FullscreenPhotoViewer id={id} mime={mime} onClose={() => setLightboxOpen(false)} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  media: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  mediaPortrait: { aspectRatio: 4 / 5 },
  mediaFrame3x4: { aspectRatio: 3 / 4, backgroundColor: '#F2F2F2' },
  image: { width: '100%', height: '100%' },
  zoomElevated: { zIndex: 50, elevation: 16 },
  lightboxRoot: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    top: 44,
    right: 18,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerActions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  mood: { width: touchTarget, height: touchTarget, justifyContent: 'center', alignItems: 'center' },
  compactMoodRow: { justifyContent: 'flex-start', gap: 0, flexWrap: 'wrap' },
  compactMood: { width: 40, height: 40, alignItems: 'flex-start' },
  moodFace: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  moodSelected: { backgroundColor: colors.header },
});
