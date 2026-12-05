import { setStringAsync } from 'expo-clipboard';
import { Check, Copy, HeartHandshake, KeyRound, LogOut, RefreshCw, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import * as api from './api';
import { MemberAvatar } from './CoupleDetails';
import type { Pending, Session } from './model';
import { OAuthButton, passwordAuthEnabled } from './OAuthButton';
import { Button, Chip, colors, Field, fonts, Notice, SectionTitle, SeparatorLabel, ui } from './ui';
import type { useWorkspace } from './useWorkspace';

type Workspace = ReturnType<typeof useWorkspace>;

function explain(error: unknown) {
  return error instanceof Error ? error.message : '요청을 완료할 수 없어요.';
}

function SignIn({ done }: { done: (session: Session) => Promise<void> }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!email.trim() || password.length < 8 || (creating && !name.trim())) {
      setError('이메일, 8자 이상 비밀번호와 필요한 이름을 입력해 주세요.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const session = creating ? await api.register(email, password, name) : await api.login(email, password);
      await done(session);
    } catch (error) { setError(explain(error)); }
    finally { setSaving(false); }
  }
  return (
    <View style={styles.card}>
      <View style={styles.cardMark}><HeartHandshake size={25} color={colors.forest} /></View>
      <Text style={styles.heading}>우리 둘의 기록 공간</Text>
      <Text style={ui.muted}>로그인한 뒤 초대 코드로 상대와 연결해요.</Text>
      <OAuthButton onSession={done} />
      {passwordAuthEnabled && (
        <>
          {creating && <Field label="이름" value={name} onChangeText={setName} maxLength={40} />}
          <Field label="이메일" value={email} onChangeText={setEmail} autoCapitalize="none"
            autoCorrect={false} keyboardType="email-address" maxLength={254} />
          <Field label="비밀번호" value={password} onChangeText={setPassword} maxLength={128} secureTextEntry />
          {error && <Notice text={error} error />}
          <Button title={saving ? '처리 중…' : creating ? '테스트 계정 만들기' : '이메일로 로그인'}
            onPress={() => void submit()} disabled={saving} />
          <Button title={creating ? '로그인 화면으로' : '테스트 계정 등록'} variant="outline"
            onPress={() => { setCreating(!creating); setError(''); }} disabled={saving} />
        </>
      )}
    </View>
  );
}

function PendingChange({ item, retry, discard, accessible }: {
  item: Pending; retry: () => void; discard: () => void; accessible: boolean;
}) {
  const [confirm, setConfirm] = useState<'retry' | 'discard'>();
  return (
    <View style={styles.pendingItem}>
      <Text style={ui.label}>{item.change.record?.title || '기록 삭제'}</Text>
      {item.change.record?.note ? <Text selectable style={ui.muted}>{item.change.record.note}</Text> : null}
      <Text style={ui.muted}>{item.issue ?? '연결되면 변경을 보내요.'}</Text>
      {confirm ? (
        <>
          <Notice text={confirm === 'retry' ? '공유 공간의 최신 기록에 이 변경을 적용할까요?' : '보내지 못한 변경을 기기에서 지울까요?'} />
          <Button title={confirm === 'retry' ? '내 변경 적용' : '변경 지우기'}
            onPress={() => { if (confirm === 'retry') retry(); else discard(); setConfirm(undefined); }} />
          <Button title="취소" variant="outline" onPress={() => setConfirm(undefined)} />
        </>
      ) : (
        <>
          {item.issue && accessible && <Button title={item.conflict ? '내 변경 적용…' : '다시 시도'} variant="outline"
            onPress={() => { if (item.conflict) setConfirm('retry'); else retry(); }} />}
          <Button title="변경 지우기…" variant="outline" onPress={() => setConfirm('discard')} />
        </>
      )}
    </View>
  );
}

export function Together({ space: workspace, openShared, editProfile }: { space: Workspace; openShared: () => void; editProfile: () => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState<{ code: string; expires: number }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(false);
  const [confirm, setConfirm] = useState<'leave' | 'logout'>();
  const { session, snapshot, pending, online, syncing } = workspace;
  const current = snapshot.space;

  async function act(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setError(false);
    try { await action(); }
    catch (error) { setNotice(explain(error)); setError(true); }
    finally { setBusy(false); }
  }

  if (workspace.loading) return <ActivityIndicator color={colors.forest} />;
  if (!session) return <SignIn done={workspace.installSession} />;
  const owner = current?.owner === session.user.id;
  const validInvite = invite && invite.expires > Date.now() && current && current.members.length < 2;
  return (
    <View style={styles.stack}>
      <SectionTitle title="함께" detail={session.user.name + ' 님'} action={<Chip label={online ? '연결됨' : '오프라인'} />} />
      <View style={styles.card}>
        <View style={styles.person}><MemberAvatar person={session.user} token={session.token} />
          <Text style={ui.label}>{session.user.name}</Text>
        </View>
        <Button title="내 프로필 편집" variant="outline" onPress={editProfile} />
      </View>
      {(notice || workspace.issue) && <Notice text={notice || workspace.issue} error={error || !online} />}
      {current ? (
        <View style={styles.card}>
          <View style={styles.cardMark}><UsersRound size={25} color={colors.forest} /></View>
          <Text style={styles.heading}>{current.name}</Text>
          {current.members.map((member) => (
            <View key={member.id} style={styles.person}>
              <MemberAvatar person={member} token={session.token} spaceId={current.id} />
              <Text style={ui.label}>{member.name}</Text>
            </View>
          ))}
          {owner && current.members.length === 1 && (
            <Button title="초대 코드 만들기" icon={KeyRound} variant="outline" disabled={busy} onPress={() => void act(async () => {
              setInvite(await api.createInvite(session.token, current.id));
            })} />
          )}
          {validInvite && (
            <>
              <Text selectable style={styles.code}>{invite.code}</Text>
              <Button title="코드 복사" icon={Copy} variant="outline" disabled={busy} onPress={() => void act(async () => {
                if (!await setStringAsync(invite.code)) throw new Error('코드를 길게 눌러 직접 복사해 주세요.');
                setNotice('초대 코드를 복사했어요. 코드는 24시간 동안 유효해요.');
              })} />
            </>
          )}
          <Button title="공유 기념일 보기" onPress={openShared} />
          <Button title={syncing ? '동기화 중…' : '새로 고침'} icon={RefreshCw} variant="outline" onPress={() => void workspace.sync()} disabled={syncing} />
          <Button title={owner ? '공유 공간 닫기…' : '연결 해제…'} variant="outline" onPress={() => setConfirm('leave')} disabled={busy} />
        </View>
      ) : (
        <View style={styles.card}>
          <Field label="새 공간 이름" value={name} onChangeText={setName} maxLength={60} placeholder="예: 우리의 기록" />
          <Button title="공유 공간 만들기" disabled={busy || !name.trim()} onPress={() => void act(async () => {
            await workspace.replaceSnapshot((token) => api.createSpace(token, name));
          })} />
          <SeparatorLabel text="초대를 받았다면" />
          <Field label="초대 코드" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} maxLength={16} />
          <Button title="초대 수락" icon={Check} variant="outline" disabled={busy || !code.trim()} onPress={() => void act(async () => {
            await workspace.replaceSnapshot((token) => api.acceptInvite(token, code));
            setCode('');
          })} />
        </View>
      )}
      {pending.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.heading}>보내지 못한 변경</Text>
          {pending.map((item) => (
            <PendingChange key={item.change.mutationId} item={item} accessible={current?.id === item.change.spaceId}
              retry={() => void act(() => workspace.resolve(item, true))}
              discard={() => void act(() => workspace.resolve(item, false))} />
          ))}
        </View>
      )}
      {confirm ? (
        <View style={styles.card}>
          <Notice error text={confirm === 'logout'
            ? '로그아웃하면 이 기기의 공유 캐시와 미전송 변경이 삭제돼요.'
            : owner ? '공유 공간을 닫으면 서버에 저장한 공유 기록과 파일을 두 사람 모두 볼 수 없어요.'
              : '연결을 해제하면 이 공간의 공유 기록에 접근할 수 없어요.'} />
          <Button title={confirm === 'logout' ? '로그아웃하기' : owner ? '공유 공간 닫기' : '연결 해제하기'}
            variant="danger" disabled={busy} onPress={() => void act(async () => {
              if (confirm === 'logout') await workspace.reset();
              else if (current) {
                await api.leaveSpace(session.token, current.id);
                await workspace.sync();
                setInvite(undefined);
              }
              setConfirm(undefined);
            })} />
          <Button title="취소" variant="outline" disabled={busy} onPress={() => setConfirm(undefined)} />
        </View>
      ) : <Button title="로그아웃…" icon={LogOut} variant="outline" onPress={() => setConfirm('logout')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 17, gap: 12 },
  cardMark: { width: 49, height: 49, borderRadius: 17, backgroundColor: colors.leaf, alignItems: 'center', justifyContent: 'center' },
  heading: { color: colors.ink, fontFamily: fonts.strong, fontSize: 21 },
  code: { color: colors.forest, backgroundColor: colors.lavender, padding: 12, fontSize: 19, fontFamily: fonts.strong, borderRadius: 11, overflow: 'hidden' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pendingItem: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 8 },
});
