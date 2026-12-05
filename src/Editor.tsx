import { randomUUID } from 'expo-crypto';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Check, Film, ImagePlus, MapPin, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { art, Drawing } from './art';
import { AvatarPicker } from './Avatars';
import { mediaSource } from './api';
import { localSource, releaseSource, remoteSource, removeAsset, storeAsset } from './media';
import { assetMime } from './media-types';
import { dateInput, entryContent, makeDraft, moods, planCategories, planStates, validDate } from './model';
import type { Entry, Kind, Profile, RecordData } from './model';
import { Button, Chip, colors, Field, IconButton, Notice, Sheet, SwitchRow, ui } from './ui';

export const entryNames: Record<Kind, string> = { event: '기념일', album: '일기', place: '장소', plan: '약속' };

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '저장할 수 없어요. 다시 시도해 주세요.';
}

export function ProfileEditor({ profile, today, close, save }: {
  profile: Profile; today: string; close: () => void; save: (profile: Profile) => Promise<void>;
}) {
  const [name, setName] = useState(profile.name);
  const [date, setDate] = useState(profile.startDate);
  const [avatars, setAvatars] = useState<[number, number]>(profile.avatars ?? [0, 1]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!validDate(date)) { setError('만난 날을 YYYY-MM-DD 형식의 날짜로 입력해 주세요.'); return; }
    setBusy(true);
    setError('');
    try {
      await save({ name: name.trim(), startDate: date, avatars });
      close();
    } catch (error) {
      setError(errorMessage(error));
    } finally { setBusy(false); }
  }

  return (
    <Sheet title="함께한 날 설정" close={close} locked={busy}>
      <Field label="우리 이름" value={name} onChangeText={setName} maxLength={40} placeholder="예: 도토리와 밤톨" />
      <Field label="처음 만난 날" value={date} onChangeText={(value) => setDate(dateInput(value))}
        keyboardType="number-pad" maxLength={10} placeholder={today} />
      <Text style={ui.muted}>처음 만난 날을 D+1로 계산해요.</Text>
      <AvatarPicker title="내 아바타" active={avatars[0]} select={(first) => setAvatars([first, avatars[1]])} />
      <AvatarPicker title="파트너 아바타" active={avatars[1]} select={(second) => setAvatars([avatars[0], second])} />
      {error && <Notice text={error} error />}
      <Button title={busy ? '저장 중…' : '저장하기'} icon={Check} onPress={() => void submit()} disabled={busy} />
    </Sheet>
  );
}

type Remote = { spaceId: string; token: string };
type Source = { uri: string; headers?: Record<string, string> };

function Video({ source }: { source: Source }) {
  const player = useVideoPlayer(source);
  return <VideoView style={styles.viewer} player={player} fullscreenOptions={{ enable: true }} nativeControls />;
}

export function Attachment({ id, mime, remote, selected, onPress }: {
  id: string; mime: string; remote?: Remote; selected?: boolean; onPress?: () => void;
}) {
  const [source, setSource] = useState<Source>();
  const [broken, setBroken] = useState(false);
  const video = mime.startsWith('video/');
  const remoteId = remote?.spaceId;
  const token = remote?.token;
  useEffect(() => {
    let mounted = true;
    let opened: string | undefined;
    setSource(undefined);
    setBroken(false);
    if (video && !selected) return;
    const loading = remoteId && token
      ? remoteSource(mediaSource(remoteId, id, token))
      : localSource(id, mime).then((uri) => ({ uri }));
    void loading.then((loaded) => {
      if (!mounted) { releaseSource(loaded.uri); return; }
      opened = loaded.uri;
      setSource(loaded);
    }).catch(() => { if (mounted) setBroken(true); });
    return () => {
      mounted = false;
      if (opened) releaseSource(opened);
    };
  }, [id, mime, remoteId, token, video, selected]);

  const contents = source
    ? video
      ? <Video source={source} />
      : <Image accessibilityLabel="앨범 사진" source={source} style={selected ? styles.viewer : styles.image} resizeMode={selected ? 'contain' : 'cover'} onError={() => setBroken(true)} />
    : video && !selected
      ? <Film size={23} color={colors.muted} />
      : <Text style={ui.muted}>{broken ? '파일을 열 수 없어요.' : '불러오는 중…'}</Text>;

  if (selected) return <View style={styles.viewerBox}>{broken && source ? <Text style={ui.muted}>파일을 열 수 없어요.</Text> : contents}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={video ? '영상 열기' : '사진 열기'} style={styles.preview} disabled={!onPress} onPress={onPress}>
      {broken && source ? <ImagePlus size={21} color={colors.muted} /> : contents}
    </Pressable>
  );
}

export function EntryEditor({ kind, entry, today, defaults, storedMedia, remote, close, commit, erase, linkedPlan }: {
  kind: Kind; entry?: Entry; today: string; defaults?: Partial<RecordData>; storedMedia: Record<string, string>; remote?: Remote; close: () => void;
  commit: (content: RecordData, files: Record<string, string>) => Promise<void>;
  erase: () => Promise<void>;
  linkedPlan?: { title: string; open: () => void };
}) {
  const [draft, setDraft] = useState<RecordData>(() => entry ? entryContent(entry) : {
    ...makeDraft(kind, today),
    ...(kind === 'plan' ? { date: '', planStatus: 'want', planCategory: 'do', favorite: false } : {}),
    ...defaults,
  });
  const [files, setFiles] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [viewing, setViewing] = useState<string>();

  function set<T extends keyof RecordData>(field: T, value: RecordData[T]) {
    setDraft((initial) => ({ ...initial, [field]: value }));
  }

  async function addFiles() {
    setBusy(true);
    setError('');
    const added: Record<string, string> = {};
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        selectionLimit: 12 - draft.media.length,
        quality: 0.9,
      });
      if (result.canceled) return;
      for (const asset of result.assets.slice(0, 12 - draft.media.length)) {
        const mime = assetMime(asset);
        const id = randomUUID();
        await storeAsset(asset, id, mime);
        added[id] = mime;
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setFiles((previous) => ({ ...previous, ...added }));
      setDraft((previous) => ({ ...previous, media: [...previous.media, ...Object.keys(added)] }));
      setBusy(false);
    }
  }

  async function dropFile(id: string) {
    if (viewing === id) setViewing(undefined);
    setDraft((previous) => ({ ...previous, media: previous.media.filter((value) => value !== id) }));
    if (files[id]) {
      const mime = files[id];
      setFiles(({ [id]: omitted, ...rest }) => rest);
      await removeAsset(id, mime).catch(() => {});
    }
  }

  async function discard() {
    await Promise.allSettled(Object.entries(files).map(([id, mime]) => removeAsset(id, mime)));
    close();
  }

  async function submit() {
    const title = kind === 'album' ? draft.title.trim() || draft.note.trim().split('\n')[0].slice(0, 40) || '우리의 일기' : draft.title.trim();
    if (kind === 'album' && !draft.note.trim() && !draft.media.length) { setError('일기를 쓰거나 사진을 첨부해 주세요.'); return; }
    if (!title) { setError('제목을 입력해 주세요.'); return; }
    if ((kind !== 'plan' || draft.date || draft.planStatus === 'scheduled') && !validDate(draft.date)) { setError('YYYY-MM-DD 형식의 날짜를 입력해 주세요.'); return; }
    setBusy(true);
    setError('');
    try {
      await commit({ ...draft, title, location: draft.location.trim(), note: draft.note.trim() }, files);
      close();
    } catch (error) {
      setError(errorMessage(error));
    } finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await erase();
      await discard();
    } catch (error) {
      setError(errorMessage(error));
    } finally { setBusy(false); }
  }

  return (
    <Sheet title={`${entryNames[kind]} ${entry ? '편집' : '추가'}`} close={() => void discard()} locked={busy}>
      {remote && <Chip label="커플 공유 공간" />}
      {linkedPlan && <Button title={`연결된 약속 · ${linkedPlan.title}`} variant="outline" onPress={linkedPlan.open} />}
      {kind === 'album' && <View style={styles.diaryTitle}>
        <Drawing source={art.acorn} size={28} /><Text style={ui.label}>우리의 오늘은?</Text>
      </View>}
      <Field label="제목" value={draft.title} onChangeText={(value) => set('title', value)} maxLength={100}
        placeholder={{ event: '예: 첫 여행', album: '예: 바닷가의 주말', place: '예: 다녀온 카페', plan: '예: 제주도 여행가기' }[kind]} />
      <Field label="날짜" value={draft.date} onChangeText={(value) => set('date', dateInput(value))}
        keyboardType="number-pad" maxLength={10} placeholder="YYYY-MM-DD" />
      {kind === 'event' && <SwitchRow label="매년 반복" enabled={draft.annual} onChange={(value) => set('annual', value)} />}
      {(kind === 'place' || kind === 'plan') && (
        <Field label="장소 또는 주소" value={draft.location} onChangeText={(value) => set('location', value)} maxLength={200} placeholder="예: 강릉 안목해변" />
      )}
      {kind === 'place' && (
        <>
          <SwitchRow label="다녀왔어요" enabled={draft.visited} onChange={(value) => set('visited', value)} />
          {draft.location.trim() && (
            <Button title="지도에서 열기" variant="outline" icon={MapPin} onPress={() => {
              const url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(draft.location.trim());
              void Linking.openURL(url).catch(() => setError('지도를 열 수 없어요.'));
            }} />
          )}
        </>
      )}
      {kind === 'plan' && (
        <>
          <Text style={ui.label}>카테고리</Text>
          <View style={styles.choiceRow}>{planCategories.map((category, index) => (
            <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: draft.planCategory === category }}
              onPress={() => set('planCategory', category)} style={[styles.choice, draft.planCategory === category && styles.choiceSelected]}>
              <Text style={ui.label}>{['가보고 싶은 곳', '먹어보고 싶은 것', '함께하고 싶은 것'][index]}</Text>
            </Pressable>
          ))}</View>
          <Text style={ui.label}>상태</Text>
          <View style={styles.choiceRow}>{planStates.map((state, index) => (
            <Pressable key={state} accessibilityRole="button" accessibilityState={{ selected: draft.planStatus === state }}
              onPress={() => set('planStatus', state)} style={[styles.choice, draft.planStatus === state && styles.choiceSelected]}>
              <Text style={ui.label}>{['소원', '하고 싶어요', '예정', '완료'][index]}</Text>
            </Pressable>
          ))}</View>
        </>
      )}
      {kind === 'album' && !draft.media.length && <Image source={art.polaroid} accessible={false} style={styles.polaroid} />}
      <Field label={kind === 'album' ? '오늘의 일기' : '메모'} value={draft.note} onChangeText={(value) => set('note', value)}
        maxLength={kind === 'album' ? 500 : 2000} multiline placeholder={kind === 'album' ? '오늘은 어떤 하루였나요?' : '기억하고 싶은 이야기를 남겨요'}
        style={kind === 'album' ? styles.diaryText : undefined} />
      {kind === 'album' && <Text style={[ui.muted, styles.characterCount]}>{draft.note.length} / 500</Text>}
      {kind === 'album' && (
        <>
          <Text style={ui.label}>오늘의 기분은 어때요?</Text>
          <View style={styles.choiceRow}>
            {moods.map((mood, index) => (
              <Pressable key={mood} accessibilityRole="button" accessibilityLabel={moodNames[index]}
                accessibilityState={{ selected: draft.mood === mood }}
                onPress={() => set('mood', draft.mood === mood ? undefined : mood)}
                style={[styles.mood, draft.mood === mood && styles.choiceSelected]}>
                <Drawing source={moodArt[index]} size={35} />
              </Pressable>
            ))}
          </View>
          {(!remote || !entry) && <SwitchRow label="이날을 도토리로 남기기" enabled={!draft.draft}
            detail={draft.draft ? '기기에만 초안으로 저장해요.' : undefined}
            onChange={(enabled) => set('draft', !enabled)} />}
        </>
      )}
      {(kind === 'album' || kind === 'plan') && (
        <View style={styles.assets}>
          <View style={styles.diaryTitle}><Drawing source={art.camera} size={24} /><Text style={ui.label}>사진을 첨부해요!</Text></View>
          {viewing && (files[viewing] || storedMedia[viewing]) && (
            <Attachment id={viewing} mime={files[viewing] || storedMedia[viewing]}
              remote={files[viewing] ? undefined : remote} selected />
          )}
          {viewing && draft.media[0] !== viewing && <Button title="대표 사진으로 설정" variant="outline"
            onPress={() => set('media', [viewing, ...draft.media.filter((id) => id !== viewing)])} />}
          {draft.media.length > 0 && (
            <View style={styles.previewGrid}>
              {draft.media.map((id) => (files[id] || storedMedia[id]) && (
                <View key={id} style={styles.previewItem}>
                  <Attachment id={id} mime={files[id] || storedMedia[id]} remote={files[id] ? undefined : remote}
                    onPress={() => setViewing(viewing === id ? undefined : id)} />
                  <IconButton label="파일 제거" icon={Trash2} onPress={() => { if (!busy) void dropFile(id); }} />
                </View>
              ))}
            </View>
          )}
          <Button title={`사진·영상 담기 (${draft.media.length}/12)`} icon={ImagePlus} variant="outline"
            onPress={() => void addFiles()} disabled={busy || draft.media.length >= 12} />
        </View>
      )}
      {error && <Notice text={error} error />}
      <Button title={busy ? '처리 중…' : kind === 'album' ? '완료' : '저장하기'} icon={Check} onPress={() => void submit()} disabled={busy || deleting} />
      {kind === 'album' && <Image source={art.coupleRest} accessible={false} style={styles.diaryArt} />}
      {entry && (
        deleting ? (
          <View style={styles.assets}>
            <Notice text="이 기록을 삭제할까요?" error />
            <Button title="삭제하기" variant="danger" onPress={() => void remove()} disabled={busy} />
            <Button title="취소" variant="outline" onPress={() => setDeleting(false)} disabled={busy} />
          </View>
        ) : <Button title="기록 삭제" variant="outline" icon={Trash2} onPress={() => setDeleting(true)} disabled={busy} />
      )}
    </Sheet>
  );
}

const moodNames = ['행복해요', '설레요', '평범해요', '아쉬워요', '속상해요'];
const moodArt = [
  require('../assets/design/mood-happy.png'), require('../assets/design/mood-excited.png'),
  require('../assets/design/mood-okay.png'), require('../assets/design/mood-disappointed.png'),
  require('../assets/design/mood-sad.png'),
];

const styles = StyleSheet.create({
  polaroid: { alignSelf: 'center', width: 159, height: 132, resizeMode: 'contain' },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { paddingHorizontal: 9, minHeight: 40, borderRadius: 17, justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  choiceSelected: { backgroundColor: colors.leaf, borderColor: colors.forest },
  mood: { width: 44, height: 44, padding: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 25, overflow: 'hidden', borderWidth: 1, borderColor: 'transparent' },
  assets: { gap: 10 },
  diaryTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diaryText: { minHeight: 154, borderRadius: 17 },
  characterCount: { textAlign: 'right', marginTop: -11 },
  diaryArt: { width: '100%', height: 105, borderRadius: 17, resizeMode: 'cover' },
  previewGrid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  previewItem: { gap: 5, alignItems: 'center' },
  preview: { width: 76, height: 76, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  viewer: { width: '100%', minHeight: 185, aspectRatio: 1.65 },
  viewerBox: { width: '100%', minHeight: 185, backgroundColor: colors.lavender, borderRadius: 13, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
});
