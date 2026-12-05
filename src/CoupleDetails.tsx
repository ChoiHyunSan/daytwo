import { randomUUID } from 'expo-crypto';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImagePlus, Send, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as api from './api';
import { Avatar, AvatarPicker } from './Avatars';
import { readAsset, releaseSource, remoteSource, removeAsset, storeAsset } from './media';
import { assetMime } from './media-types';
import type { Comment, Entry, Person, Session, Space } from './model';
import { Button, colors, Field, IconButton, Notice, Sheet, ui } from './ui';

function explain(error: unknown) {
  return error instanceof Error ? error.message : '요청을 완료할 수 없어요.';
}

export function MemberAvatar({ person, token, spaceId }: { person?: Person; token: string; spaceId?: string }) {
  const [source, setSource] = useState<{ uri: string; headers?: Record<string, string> }>();
  const personId = person?.id;
  const mime = person?.avatarMime;
  const version = person?.avatarVersion;
  useEffect(() => {
    let mounted = true;
    let opened: string | undefined;
    setSource(undefined);
    if (personId && mime) {
      const current = { id: personId, name: '', avatar: 0, avatarMime: mime, avatarVersion: version ?? 0 };
      void remoteSource(api.avatarSource(current, token, spaceId)).then((asset) => {
        if (!mounted) { releaseSource(asset.uri); return; }
        opened = asset.uri;
        setSource(asset);
      }).catch(() => {});
    }
    return () => {
      mounted = false;
      if (opened) releaseSource(opened);
    };
  }, [personId, mime, version, spaceId, token]);
  return source
    ? <Image accessible={false} source={source} style={styles.avatar} onError={() => setSource(undefined)} />
    : <Avatar index={person?.avatar ?? 3} />;
}

export function AccountEditor({ session, close, done }: {
  session: Session; close: () => void; done: (person: Session['user']) => Promise<void>;
}) {
  const [name, setName] = useState(session.user.name);
  const [avatar, setAvatar] = useState(session.user.avatar ?? 0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(action: () => Promise<Session['user']>, finish = false) {
    setBusy(true);
    setError('');
    try {
      await done(await action());
      if (finish) close();
    } catch (error) { setError(explain(error)); }
    finally { setBusy(false); }
  }

  async function pick() {
    setBusy(true);
    setError('');
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (result.canceled || !result.assets.length) return;
      const asset = result.assets[0];
      const mime = assetMime(asset);
      const id = randomUUID();
      await storeAsset(asset, id, mime);
      try {
        const bytes = await readAsset(id, mime);
        if (bytes.byteLength > 2 * 1024 * 1024) throw new Error('일러스트는 2MB까지 등록할 수 있어요.');
        await done(await api.putAvatar(session.token, mime, bytes));
      } finally {
        await removeAsset(id, mime).catch(() => {});
      }
    } catch (error) { setError(explain(error)); }
    finally { setBusy(false); }
  }

  return (
    <Sheet title="내 프로필" close={close} locked={busy}>
      <View style={styles.profile}><MemberAvatar person={session.user} token={session.token} /><Text style={ui.label}>{session.user.name}</Text></View>
      <Field label="이름" value={name} onChangeText={setName} maxLength={40} />
      <AvatarPicker title="기본 일러스트" active={avatar} select={setAvatar} />
      <Button title="내 일러스트 올리기" icon={ImagePlus} variant="outline" disabled={busy} onPress={() => void pick()} />
      {session.user.avatarMime && <Button title="등록 이미지 제거" variant="outline" disabled={busy}
        onPress={() => void act(() => api.deleteAvatar(session.token))} />}
      {error && <Notice text={error} error />}
      <Button title="프로필 저장" onPress={() => void act(() => api.updateProfile(session.token, name, avatar), true)}
        disabled={!name.trim() || busy} />
    </Sheet>
  );
}

export function CommentsEditor({ session, space, entry, close }: {
  session: Session; space: Space; entry: Entry; close: () => void;
}) {
  const [items, setItems] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [draftId, setDraftId] = useState(randomUUID);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const { token } = session;
  const spaceId = space.id;
  const recordId = entry.id;
  useEffect(() => {
    let mounted = true;
    const load = () => api.getComments(token, spaceId, recordId).then((comments) => {
      if (mounted) setItems(comments);
    }).catch((error) => { if (mounted) setError(explain(error)); });
    void load();
    const timer = setInterval(() => { void load(); }, 8000);
    return () => { mounted = false; clearInterval(timer); };
  }, [token, spaceId, recordId]);

  async function change(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      setItems(await api.getComments(token, spaceId, recordId));
    } catch (error) { setError(explain(error)); }
    finally { setBusy(false); }
  }

  return (
    <Sheet title="우리의 코멘트" close={close} locked={busy}>
      <Text style={ui.label}>{entry.title}</Text>
      {!items.length && <Text style={ui.muted}>이 일기에 첫 코멘트를 남겨요.</Text>}
      {items.map((comment) => {
        const author = space.members.find(({ id }) => id === comment.authorId);
        return (
          <View key={comment.id} style={styles.comment}>
            <MemberAvatar person={author} token={token} spaceId={spaceId} />
            <View style={ui.grow}>
              <Text style={ui.label}>{author?.name ?? '이전 멤버'}</Text>
              <Text style={ui.muted}>{comment.body}</Text>
              <Text style={ui.muted}>{new Date(Number(comment.createdAt)).toLocaleString('ko-KR')}</Text>
              {confirm === comment.id && <Button title="코멘트 삭제 확인" variant="danger" disabled={busy}
                onPress={() => void change(async () => {
                  await api.deleteComment(token, spaceId, recordId, comment.id);
                  setConfirm('');
                })} />}
            </View>
            {comment.authorId === session.user.id && <IconButton label="코멘트 삭제" icon={Trash2}
              onPress={() => setConfirm(confirm === comment.id ? '' : comment.id)} />}
          </View>
        );
      })}
      <Field label="코멘트" value={body} onChangeText={(value) => { setBody(value); setDraftId(randomUUID()); }}
        maxLength={500} multiline placeholder="상대에게 한마디 남겨요" />
      {error && <Notice text={error} error />}
      <Button title="코멘트 남기기" icon={Send} disabled={!body.trim() || busy} onPress={() => void change(async () => {
        await api.postComment(token, spaceId, recordId, draftId, body.trim());
        setBody('');
        setDraftId(randomUUID());
      })} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lavender },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  comment: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderBottomColor: colors.line, borderBottomWidth: 1, paddingBottom: 10 },
});
