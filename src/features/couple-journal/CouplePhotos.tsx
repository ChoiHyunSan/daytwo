import { randomUUID } from 'expo-crypto';
import { Asset } from 'expo-asset';
import { setStringAsync } from 'expo-clipboard';
import { Directory, File } from 'expo-file-system';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { VideoView, useVideoPlayer } from 'expo-video';
import {
  Camera, Copy, Download, Frown, ImagePlus, MapPin, Meh, MessageCircle, MoreHorizontal,
  Pencil, Plus, Share2, Smile, Trash2, UserRound, UsersRound, X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from 'react';
import {
  FlatList, Image, PanResponder, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type ViewStyle,
} from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { assetMime } from '../../services/media/media-types';
import { isDemo } from '../../config/appVariant';
import { coupleDemoMedia } from './coupleDemoMedia';
import { localSource, releaseSource, removeAsset, storeAsset } from '../../services/media/media';
import { weekdayOf } from '../../shared/domain/holidays';
import { dateLabel, makeDaylogDraft, type DaylogEntry, type Mood } from '../../shared/domain/model';
import { symbolPalette, type PersonIndex, type PhotoComment, type SymbolColors } from './coupleJournal';
import { Button, colors, Field, fonts, IconButton, Notice, Sheet, touchTarget, ui, useLayout } from '../../shared/ui/ui';

const moods = [
  ['happy', '좋아요', Smile], ['okay', '보통이에요', Meh], ['disappointed', '아쉬워요', Frown],
] as const;
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

export function MoodChoices({ value, onChange, compact = false }: {
  value?: Mood; onChange: (mood?: Mood) => void; compact?: boolean;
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

export function PhotoMedia({ id, mime, view = false, portrait = false, fill = false }: {
  id?: string; mime?: string; view?: boolean; portrait?: boolean; fill?: boolean;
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
    void localSource(id, mime).then((uri) => {
      if (!alive) releaseSource(uri);
      else { opened = uri; setSource({ id, uri }); }
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; if (opened) releaseSource(opened); };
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

export function PhotoGallery({ records, media, pair, scope, setScope, dress, open, add }: {
  records: DaylogEntry[];
  media: Record<string, string>;
  pair: ReactElement;
  open: (entry: DaylogEntry, index: number) => void;
  add: () => void;
  scope: 'mine' | 'partner' | 'together';
  setScope: (scope: 'mine' | 'together') => void;
  dress: () => void;
}) {
  const { width } = useLayout();
  const columns = width >= 620 ? 4 : 3;
  const tileWidth = (width - 2 * (columns - 1)) / columns;
  const modes = [['mine', scope === 'partner' ? '파트너 데이로그' : '내 데이로그', UserRound], ['together', '함께 데이로그', UsersRound]] as const;
  const showAddTile = scope !== 'partner';
  const gridData: (DaylogEntry | null)[] = showAddTile ? [...records, null] : records;

  return (
    <FlatList
      key={`${columns}-${scope}`}
      data={gridData}
      keyExtractor={(item) => item?.id ?? 'add'}
      numColumns={columns}
      columnWrapperStyle={styles.galleryRow}
      contentContainerStyle={styles.gallery}
      ListHeaderComponent={
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="데이로그 아바타 꾸미기" onPress={dress}>
            {pair}
          </Pressable>
          <View style={styles.galleryModes}>
            {modes.map(([mode, label, Icon]) => {
              const selected = (mode === 'mine' && (scope === 'mine' || scope === 'partner')) || scope === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  aria-selected={selected}
                  onPress={() => setScope(mode)}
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
            style={({ pressed }) => [{ width: tileWidth }, pressed && ui.dim]}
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
  );
}

function PhotoArrow({ next = false, onPress }: { next?: boolean; onPress: () => void }) {
  return (
    <View pointerEvents="box-none" style={[styles.arrowRail, next ? styles.arrowRight : styles.arrowLeft]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={next ? '다음 사진' : '이전 사진'}
        onPress={onPress}
        style={({ pressed }) => [styles.arrowTarget, pressed && ui.dim]}
      >
        <Svg width={12} height={14} viewBox="0 0 12 14" accessible={false}>
          <Polygon points={next ? '2,0 12,7 2,14' : '10,0 0,7 10,14'} fill={colors.white} fillOpacity={0.55} />
        </Svg>
      </Pressable>
    </View>
  );
}

function NativePhotoPager({ ids, media, width, position, onPage, scrollRef }: {
  ids: string[]; media: Record<string, string>; width: number; position: number;
  onPage: (index: number) => void; scrollRef: RefObject<ScrollView | null>;
}) {
  const [initialOffset] = useState(() => ({ x: position * width, y: 0 }));
  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      pagingEnabled
      nestedScrollEnabled
      directionalLockEnabled
      contentOffset={initialOffset}
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={({ nativeEvent }) => {
        onPage(Math.min(ids.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / width))));
      }}
    >
      {ids.map((id, index) => (
        <View
          key={`${id}-${index}`}
          style={{ width, aspectRatio: 4 / 5 }}
          accessibilityElementsHidden={index !== position}
          importantForAccessibility={index === position ? 'auto' : 'no-hide-descendants'}
        >
          {(index === position || (Math.abs(index - position) <= 1 && !media[id]?.startsWith('video/'))) && (
            <PhotoMedia id={id} mime={media[id]} view portrait fill />
          )}
        </View>
      ))}
    </ScrollView>
  );
}

function DaylogFeedCard({
  entry,
  media,
  authorIndex,
  authorName,
  tone,
  comments,
  names,
  active,
  initialIndex,
  dirtyComment,
  onStartReply,
  onEditComment,
  onDeleteComment,
  onEditEntry,
  onFeedback,
}: {
  entry: DaylogEntry;
  media: Record<string, string>;
  authorIndex: PersonIndex;
  authorName: string;
  tone: { fill: string; ink: string };
  comments: PhotoComment[];
  names: [string, string];
  active: PersonIndex;
  initialIndex: number;
  dirtyComment: boolean;
  onStartReply: (entryId: string) => void;
  onEditComment: (entryId: string, comment: PhotoComment) => void;
  onDeleteComment: (entryId: string, commentId: string) => void;
  onEditEntry: (entry: DaylogEntry, index: number) => void;
  onFeedback: (text: string) => void;
}) {
  const [position, setPosition] = useState(Math.min(initialIndex, Math.max(0, entry.media.length - 1)));
  const [expanded, setExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [photoWidth, setPhotoWidth] = useState(0);
  const photoScroll = useRef<ScrollView>(null);
  const { height } = useLayout();

  const id = entry.media[position];
  const photoCount = entry.media.length;
  const nativePaging = Platform.OS !== 'web' && photoCount > 1;
  const isMine = authorIndex === active;

  function movePhoto(direction: number) {
    const next = Math.min(photoCount - 1, Math.max(0, position + direction));
    if (nativePaging) photoScroll.current?.scrollTo({ x: next * photoWidth, animated: false });
    setPosition(next);
  }

  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) =>
          numberActiveTouches === 1 && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4,
        onPanResponderRelease: (_, { dx, dy }) => {
          if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            setPosition((index) => Math.min(photoCount - 1, Math.max(0, index + (dx < 0 ? 1 : -1))));
          }
        },
      }),
    [photoCount],
  );

  async function shareRecord() {
    setMoreOpen(false);
    const message = [entry.title, entry.note !== entry.title && entry.note, dateLabel(entry.date)].filter(Boolean).join('\n');
    try {
      if (Platform.OS !== 'web') await Share.share({ message });
      else if (navigator.share) await navigator.share({ text: message });
      else if (await setStringAsync(message)) onFeedback('기록을 복사했어요.');
    } catch (err) {
      if (!(err instanceof Error) || err.name !== 'AbortError') onFeedback('기록을 공유할 수 없어요.');
    }
  }

  async function download() {
    setMoreOpen(false);
    if (!id || !media[id]) return;
    const sample = isDemo ? coupleDemoMedia[id] : undefined;
    let uri: string | undefined;
    try {
      const type = media[id];
      if (sample) {
        const asset = await Asset.fromModule(sample).downloadAsync();
        uri = asset.localUri ?? asset.uri;
      } else uri = await localSource(id, type);
      const extension = (type.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '');
      const filename = `데이로그-${entry.date}-${position + 1}.${extension}`;
      if (Platform.OS === 'web') {
        const link = document.createElement('a');
        link.href = uri;
        link.download = filename;
        link.click();
      } else {
        const directory = await Directory.pickDirectoryAsync();
        const contents = await new File(uri).bytes();
        const destination = directory.createFile(filename, type);
        try {
          destination.write(contents);
        } catch (err) {
          try { destination.delete(); } catch { /* Keep the original write error. */ }
          throw err;
        }
      }
      onFeedback('파일을 저장했어요.');
    } catch (err) {
      if (!/cancel/i.test(String(err))) onFeedback('파일을 저장할 수 없어요.');
    } finally {
      if (uri && !sample) releaseSource(uri);
    }
  }

  const displayBody = entry.note || entry.title;
  const needsExpand = displayBody.length > 72 || displayBody.split('\n').length > 2;

  return (
    <View style={styles.feedCard}>
      <View style={styles.recordAuthorRow}>
        <View style={styles.recordAuthorMeta}>
          <View style={styles.detailActions}>
            <View style={[styles.authorCircle, { backgroundColor: tone.fill, borderColor: tone.ink }]} />
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.authorName}>
              {authorName}
            </Text>
          </View>
          <Text style={styles.recordDate}>
            {dateLabel(entry.date)}({weekdays[weekdayOf(entry.date)]})
          </Text>
        </View>
        {!isMine && (
          <IconButton
            label={`${authorName} 기록 더보기`}
            icon={MoreHorizontal}
            onPress={() => setMoreOpen((prev) => !prev)}
          />
        )}
      </View>

      {moreOpen && (
        <View style={styles.moreMenu}>
          <Button title="기록 공유" variant="quiet" icon={Share2} onPress={() => void shareRecord()} />
          {!!id && <Button title="사진·영상 저장" variant="quiet" icon={Download} onPress={() => void download()} />}
        </View>
      )}

      {!!id && (
        <View
          onLayout={nativePaging ? ({ nativeEvent }) => setPhotoWidth(nativeEvent.layout.width) : undefined}
          style={
            height < 700
              ? { width: '100%', maxWidth: Math.max(110, Math.floor(((height - 160) * 4) / 5)), alignSelf: 'center' }
              : undefined
          }
        >
          {nativePaging && photoWidth > 0 ? (
            <NativePhotoPager
              key={photoWidth}
              ids={entry.media}
              media={media}
              width={photoWidth}
              position={position}
              onPage={setPosition}
              scrollRef={photoScroll}
            />
          ) : (
            <View
              {...(photoCount > 1 && !media[id]?.startsWith('video/') ? swipe.panHandlers : undefined)}
              style={Platform.OS === 'web' && photoCount > 1 ? styles.photoSwipe : undefined}
            >
              <PhotoMedia id={id} mime={media[id]} view portrait fill />
            </View>
          )}
          {position > 0 && <PhotoArrow onPress={() => movePhoto(-1)} />}
          {position < photoCount - 1 && <PhotoArrow next onPress={() => movePhoto(1)} />}
        </View>
      )}

      <View style={[styles.detailActions, styles.recordActions]}>
        <IconButton
          label="코멘트 쓰기"
          icon={MessageCircle}
          onPress={() => onStartReply(entry.id)}
        />
        {!!id && <IconButton label="사진·영상 저장" icon={Download} onPress={() => void download()} />}
        {isMine && (
          <IconButton
            label="기록 편집"
            icon={Pencil}
            onPress={() => {
              if (!dirtyComment) onEditEntry(entry, position);
            }}
          />
        )}
        <View style={ui.grow} />
        <IconButton label="기록 공유" icon={Share2} onPress={() => void shareRecord()} />
      </View>

      <View style={styles.recordCopy}>
        <Text numberOfLines={expanded ? undefined : 2} ellipsizeMode="tail" style={styles.body}>
          <Text style={styles.inlineAuthor}>{authorName} </Text>
          {displayBody}
        </Text>
        {needsExpand && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => setExpanded(!expanded)}
            style={styles.moreTarget}
          >
            <Text style={styles.moreLabel}>{expanded ? '접기' : '더보기'}</Text>
          </Pressable>
        )}
        {!!entry.location && (
          <View style={styles.place}>
            <MapPin size={15} color={colors.primary} />
            <Text numberOfLines={1} ellipsizeMode="tail" style={[ui.muted, ui.grow]}>
              {entry.location}
            </Text>
          </View>
        )}
      </View>

      {!!comments.length && (
        <View style={styles.commentThread}>
          {comments.map((item) => (
            <View key={item.id} style={styles.commentRow}>
              <Text style={styles.commentText}>
                ㄴ {names[item.author] || (item.author === 0 ? '나' : '파트너')} ㅣ {item.note}
              </Text>
              {item.author === active && (
                <View style={styles.commentTools}>
                  <IconButton
                    label={`${item.note} 코멘트 수정`}
                    icon={Pencil}
                    onPress={() => onEditComment(entry.id, item)}
                  />
                  <IconButton
                    label={`${item.note} 코멘트 삭제`}
                    icon={Trash2}
                    onPress={() => onDeleteComment(entry.id, item.id)}
                  />
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function PhotoDetail({
  entries,
  initialId,
  initialIndex,
  media,
  authors,
  symbolColors,
  commentsMap,
  names,
  active,
  startReply,
  saveComment,
  deleteComment,
  edit,
  close,
}: {
  entries: DaylogEntry[];
  initialId: string;
  initialIndex: number;
  media: Record<string, string>;
  authors: Record<string, PersonIndex>;
  symbolColors: SymbolColors;
  commentsMap: Record<string, PhotoComment[]>;
  names: [string, string];
  active: PersonIndex;
  startReply?: boolean;
  saveComment: (entryId: string, note: string, id?: string) => Promise<void>;
  deleteComment: (entryId: string, id: string) => Promise<void>;
  edit: (entry: DaylogEntry, index: number) => void;
  close: () => void;
}) {
  const startIndex = Math.max(0, entries.findIndex((item) => item.id === initialId));
  const orderedFeed = entries.slice(startIndex);
  const [replyEntryId, setReplyEntryId] = useState<string | undefined>(startReply ? initialId : undefined);
  const [editingComment, setEditingComment] = useState<PhotoComment>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const dirtyComment = note !== (editingComment?.note ?? '');

  function stopReply() {
    setReplyEntryId(undefined);
    setEditingComment(undefined);
    setNote('');
    setError('');
  }

  function openReply(entryId: string, comment?: PhotoComment) {
    if (dirtyComment) {
      setError('작성 중인 코멘트를 먼저 저장하거나 취소해 주세요.');
      return;
    }
    setReplyEntryId(entryId);
    setEditingComment(comment);
    setNote(comment?.note ?? '');
    setError('');
  }

  async function send() {
    if (!replyEntryId || !note.trim() || busy) return;
    setBusy(true);
    try {
      await saveComment(replyEntryId, note.trim(), editingComment?.id);
      stopReply();
    } catch {
      setError('코멘트를 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  async function removeComment(entryId: string, commentId: string) {
    if (busy) return;
    setBusy(true);
    try {
      await deleteComment(entryId, commentId);
      if (editingComment?.id === commentId) stopReply();
    } catch {
      setError('코멘트를 삭제할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="기록"
      close={close}
      fullHeight
      plainHeader
      contentStyle={styles.recordContent}
      dirty={dirtyComment}
      locked={busy}
      footer={
        replyEntryId ? (
          <View style={styles.reply}>
            {!!error && <Notice text={error} error />}
            <Field
              label="코멘트"
              value={note}
              onChangeText={(value) => { setNote(value); setError(''); }}
              maxLength={400}
            />
            <View style={styles.replyActions}>
              <Button title="취소" variant="quiet" disabled={busy} onPress={stopReply} />
              <Button
                title={editingComment ? '코멘트 수정 저장' : '코멘트 남기기'}
                disabled={busy || !note.trim() || !dirtyComment}
                onPress={() => void send()}
              />
            </View>
          </View>
        ) : undefined
      }
    >
      {!!feedback && (
        <View style={styles.feedbackWrap}>
          <Notice text={feedback} />
        </View>
      )}
      {!!error && !replyEntryId && (
        <View style={styles.feedbackWrap}>
          <Notice text={error} error />
        </View>
      )}
      {orderedFeed.map((entry, idx) => {
        const authorIndex = authors[entry.id] ?? 0;
        const authorName = names[authorIndex] || (authorIndex === 0 ? '나' : '파트너');
        const tone = symbolPalette[symbolColors[authorIndex]] ?? symbolPalette[0];
        return (
          <DaylogFeedCard
            key={entry.id}
            entry={entry}
            media={media}
            authorIndex={authorIndex}
            authorName={authorName}
            tone={tone}
            comments={commentsMap[entry.id] ?? []}
            names={names}
            active={active}
            initialIndex={idx === 0 ? initialIndex : 0}
            dirtyComment={dirtyComment}
            onStartReply={(entryId) => openReply(entryId)}
            onEditComment={(entryId, comment) => openReply(entryId, comment)}
            onDeleteComment={(entryId, commentId) => void removeComment(entryId, commentId)}
            onEditEntry={(target, pos) => edit(target, pos)}
            onFeedback={setFeedback}
          />
        );
      })}
    </Sheet>
  );
}

export function PhotoComposer({ entry, today, media, save, erase, close }: {
  entry?: DaylogEntry;
  today: string;
  media: Record<string, string>;
  save: (entry: DaylogEntry, files: Record<string, string>) => Promise<void>;
  erase: () => Promise<void>;
  close: () => void;
}) {
  const [note, setNote] = useState(entry?.note ?? '');
  const [title, setTitle] = useState(entry?.title ?? '');
  const [location, setLocation] = useState(entry?.location ?? '');
  const [mood, setMood] = useState<Mood | undefined>(entry?.mood);
  const [ids, setIds] = useState(entry?.media ?? []);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const fieldDate = entry?.date ?? today;
  const dirty =
    title !== (entry?.title ?? '') ||
    note !== (entry?.note ?? '') ||
    location !== (entry?.location ?? '') ||
    mood !== entry?.mood ||
    ids.join() !== (entry?.media ?? []).join();
  const writing = useRef(false);

  async function attach(camera = false) {
    if (writing.current || ids.length >= 12) return;
    writing.current = true;
    setBusy(true);
    setError('');
    const stored: Record<string, string> = {};
    try {
      if (camera && !(await requestCameraPermissionsAsync()).granted) {
        setError('사진을 찍으려면 카메라 권한을 허용해 주세요.');
        return;
      }
      const result = camera
        ? await launchCameraAsync({ quality: 0.85 })
        : await launchImageLibraryAsync({
            mediaTypes: ['images', 'videos'],
            allowsMultipleSelection: true,
            selectionLimit: 12 - ids.length,
            quality: 0.85,
          });
      if (result.canceled) return;
      for (const asset of result.assets.slice(0, 12 - ids.length)) {
        const type = assetMime(asset);
        const id = randomUUID();
        await storeAsset(asset, id, type);
        stored[id] = type;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일을 추가할 수 없어요.');
    } finally {
      setFiles((current) => ({ ...current, ...stored }));
      setIds((current) => [...current, ...Object.keys(stored)]);
      writing.current = false;
      setBusy(false);
    }
  }

  async function discard() {
    await Promise.allSettled(Object.entries(files).map(([id, mime]) => removeAsset(id, mime)));
    close();
  }

  async function submit(remove = false) {
    if (writing.current) return;
    if (!remove && !title.trim() && !note.trim() && !ids.length) {
      setError('내용을 쓰거나 사진을 추가해 주세요.');
      return;
    }
    writing.current = true;
    setBusy(true);
    try {
      if (remove) {
        await erase();
        await discard();
      } else {
        await save(
          {
            ...(entry ?? makeDaylogDraft(fieldDate)),
            id: entry?.id ?? randomUUID(),
            version: (entry?.version ?? 0) + 1,
            title: title.trim() || note.trim().split('\n')[0].slice(0, 40) || '사진 기록',
            note: note.trim(),
            location: location.trim(),
            mood,
            media: ids,
          },
          Object.fromEntries(Object.entries(files).filter(([id]) => ids.includes(id))),
        );
        await Promise.allSettled(
          Object.entries(files).filter(([id]) => !ids.includes(id)).map(([id, mime]) => removeAsset(id, mime)),
        );
        close();
      }
    } catch {
      setError('기록을 저장할 수 없어요.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={entry ? '기록 편집' : '기록 추가'}
      fullHeight
      plainHeader
      close={() => void discard()}
      dirty={dirty}
      locked={busy}
      unsavedMessage="지금 닫으면 고른 사진과 적어 둔 이야기가 사라져요"
      footer={
        <View style={styles.composerFooter}>
          {!!error && <Notice text={error} error />}
          <MoodChoices value={mood} onChange={setMood} />
          <View style={styles.centerActions}>
            <View style={styles.upload}>
              <Button title={entry ? '저장' : '업로드'} disabled={busy} onPress={() => void submit()} />
            </View>
          </View>
        </View>
      }
    >
      <Text style={styles.composerDate}>
        {dateLabel(fieldDate)}({weekdays[weekdayOf(fieldDate)]})
      </Text>
      {!!ids.length && (
        <ScrollView horizontal contentContainerStyle={styles.previewRow}>
          {ids.map((id, index) => (
            <View key={id} style={styles.preview}>
              <PhotoMedia id={id} mime={files[id] ?? media[id]} portrait />
              <View style={styles.removePreview}>
                <IconButton
                  label={`${index + 1}번 사진 제거`}
                  icon={X}
                  disabled={busy}
                  onPress={() => setIds(ids.filter((value) => value !== id))}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      <View style={[styles.composerMedia, !!ids.length && styles.composerMediaInline]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="사진 찍기"
          disabled={busy || ids.length >= 12}
          onPress={() => void attach(true)}
          style={({ pressed }) => [styles.attachmentTarget, pressed && ui.pressed]}
        >
          <Camera size={25} color={colors.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="사진·영상 추가"
          disabled={busy || ids.length >= 12}
          onPress={() => void attach()}
          style={({ pressed }) => [styles.attachmentTarget, pressed && ui.pressed]}
        >
          <View style={styles.attachmentAdd}>
            <Plus size={20} color={colors.muted} />
          </View>
        </Pressable>
      </View>
      <View style={styles.placeInput}>
        <MapPin size={18} color={colors.primary} />
        <TextInput
          accessibilityLabel="위치"
          placeholder="위치"
          placeholderTextColor={colors.muted}
          maxLength={120}
          value={location}
          onChangeText={setLocation}
          style={styles.locationInput}
        />
      </View>
      {!!entry && <Field label="기록 제목" value={title} onChangeText={setTitle} maxLength={80} />}
      <TextInput
        accessibilityLabel="기록 내용"
        placeholder="오늘 하루를 기록해보세요."
        placeholderTextColor={colors.muted}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1000}
        style={[styles.editor, !entry && styles.newEntryText]}
      />
      {!!entry && (
        confirm ? (
          <View style={styles.reply}>
            <Text style={ui.label}>기록을 삭제하시겠습니까?</Text>
            <View style={styles.replyActions}>
              <Button title="취소" variant="outline" onPress={() => setConfirm(false)} />
              <Button title="삭제" variant="danger" disabled={busy} onPress={() => void submit(true)} />
            </View>
          </View>
        ) : (
          <Button title="기록 삭제" icon={Trash2} variant="danger" onPress={() => setConfirm(true)} />
        )
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  media: {
    width: '100%', aspectRatio: 1, backgroundColor: colors.surface,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  mediaPortrait: { aspectRatio: 4 / 5 },
  image: { width: '100%', height: '100%' },
  gallery: { paddingBottom: 24, gap: 2 },
  galleryRow: { gap: 2 },
  galleryModes: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  galleryMode: {
    flex: 1, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 2, borderColor: 'transparent',
  },
  gallerySelected: { borderColor: '#D86C93' },
  emptyGallery: { alignItems: 'center', paddingVertical: 48 },
  multiplePhotos: { position: 'absolute', top: 8, right: 8 },
  tileTitle: { ...ui.muted, paddingHorizontal: 4, paddingVertical: 2 },
  addTile: { aspectRatio: 4 / 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAEAEA' },
  photoSwipe: { touchAction: 'pan-y' } as ViewStyle & { touchAction: 'pan-y' },
  arrowRail: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  arrowLeft: { left: 0 },
  arrowRight: { right: 0 },
  arrowTarget: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  detailActions: { flexDirection: 'row', alignItems: 'center' },
  recordContent: { paddingHorizontal: 0, paddingTop: 0, gap: 0 },
  feedbackWrap: { paddingHorizontal: 18, paddingTop: 10 },
  feedCard: { paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
  recordAuthorRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, paddingTop: 12, paddingBottom: 8 },
  recordAuthorMeta: { flex: 1, minWidth: 0, gap: 2 },
  authorCircle: {
    width: 18, height: 18, borderRadius: 9, backgroundColor: colors.header,
    borderColor: colors.primary, borderWidth: 1, marginRight: 6, flexShrink: 0,
  },
  authorName: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 20, color: colors.ink, letterSpacing: -0.2, flexShrink: 1 },
  moreMenu: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6, paddingHorizontal: 14, paddingBottom: 6 },
  recordActions: { paddingHorizontal: 12, paddingTop: 4 },
  recordCopy: { paddingHorizontal: 22, paddingTop: 2, gap: 4 },
  inlineAuthor: { fontFamily: fonts.strong, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 14, color: colors.ink, lineHeight: 21, letterSpacing: -0.15 },
  recordDate: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, lineHeight: 16 },
  place: { flexDirection: 'row', gap: 5, alignItems: 'center', marginTop: 2 },
  moreTarget: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  moreLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  commentThread: { paddingLeft: 32, paddingRight: 12, marginTop: 6, gap: 2 },
  commentRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  commentText: { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: '#360B0B', letterSpacing: -0.15 },
  commentTools: { flexDirection: 'row', alignItems: 'center' },
  reply: { gap: 8 },
  replyActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 },
  previewRow: { gap: 8 },
  preview: { width: 240, maxWidth: '76%', alignItems: 'center' },
  removePreview: { position: 'absolute', top: 2, right: 2, borderRadius: 24, backgroundColor: '#FFFFFFD9' },
  editor: {
    ...ui.input, backgroundColor: colors.white, borderWidth: 0, minHeight: 180, paddingHorizontal: 4,
    textAlignVertical: 'top', fontSize: 15, lineHeight: 22,
  },
  newEntryText: { marginTop: 8 },
  composerMedia: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  composerMediaInline: { marginTop: -4 },
  composerDate: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, lineHeight: 18 },
  placeInput: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  locationInput: { ...ui.input, flex: 1, backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0 },
  attachmentTarget: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  attachmentAdd: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#EAEAEA' },
  composerFooter: { gap: 6, marginBottom: 8 },
  centerActions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  upload: { minWidth: 112 },
  mood: { width: touchTarget, height: touchTarget, justifyContent: 'center', alignItems: 'center' },
  compactMoodRow: { justifyContent: 'flex-start', gap: 0, flexWrap: 'wrap' },
  compactMood: { width: 40, height: 40, alignItems: 'flex-start' },
  moodFace: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  moodSelected: { backgroundColor: colors.header },
});
