import { VideoView, useVideoPlayer } from 'expo-video';
import { Frown, ImagePlus, Meh, Smile } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { isDemo } from '../../config/appVariant';
import { localSource, releaseSource } from '../../services/media/media';
import type { Mood } from '../../shared/domain/model';
import { colors, touchTarget, ui } from '../../shared/ui/ui';
import { coupleDemoMedia } from './coupleDemoMedia';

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

export function PhotoMedia({
  id,
  mime,
  view = false,
  portrait = false,
  fill = false,
}: {
  id?: string;
  mime?: string;
  view?: boolean;
  portrait?: boolean;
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
    <View style={[styles.media, portrait && styles.mediaPortrait]}>
      {(uri || sample) && !failed && (uri && video && view ? (
        <Movie uri={uri} />
      ) : (
        <Image
          source={sample ?? { uri }}
          accessibilityLabel="기록 사진"
          resizeMode={view && !fill ? 'contain' : 'cover'}
          style={styles.image}
          onError={() => setFailed(true)}
        />
      ))}
      {((!uri && !sample) || failed) && <ImagePlus size={24} color={colors.muted} />}
    </View>
  );
}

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
  image: { width: '100%', height: '100%' },
  centerActions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  mood: { width: touchTarget, height: touchTarget, justifyContent: 'center', alignItems: 'center' },
  compactMoodRow: { justifyContent: 'flex-start', gap: 0, flexWrap: 'wrap' },
  compactMood: { width: 40, height: 40, alignItems: 'flex-start' },
  moodFace: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  moodSelected: { backgroundColor: colors.header },
});
