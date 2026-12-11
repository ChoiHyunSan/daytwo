import { setStringAsync } from 'expo-clipboard';
import { Check, ChevronRight, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { reminderSupported, requestReminders } from '../../../services/reminders/reminders';
import { dateInput, validDate } from '../../../shared/domain/model';
import { Button, colors, Field, IconButton, Notice, Sheet, SwitchRow, ui } from '../../../shared/ui/ui';
import { bubbleMaxLength, type CoupleJournal, type PersonIndex } from '../coupleJournal';

function SettingsRow({ title, open, last = false }: { title: string; open: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [styles.settingsRow, last && styles.settingsRowLast, pressed && ui.pressed]}
    >
      <Text numberOfLines={1} ellipsizeMode="tail" style={[ui.label, ui.grow]}>
        {title}
      </Text>
      <ChevronRight size={16} color={colors.muted} />
    </Pressable>
  );
}

export function RelationshipEditor({
  data,
  today,
  close,
  save,
}: {
  data: CoupleJournal;
  today: string;
  close: () => void;
  save: (value: Pick<CoupleJournal, 'name' | 'firstDay' | 'includeFirstDay' | 'anniversaryReminder'>) => Promise<void>;
}) {
  const [name, setName] = useState(data.name);
  const [firstDay, setDate] = useState(data.firstDay);
  const [includeFirstDay, countFirst] = useState(data.includeFirstDay);
  const [anniversaryReminder, notify] = useState(data.anniversaryReminder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!validDate(firstDay)) {
      setError('처음 만난 날을 YYYY-MM-DD로 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      if (anniversaryReminder && !data.anniversaryReminder && reminderSupported && !(await requestReminders())) {
        setError('기기의 알림 권한을 허용해 주세요.');
        return;
      }
      await save({ name: name.trim(), firstDay, includeFirstDay, anniversaryReminder });
      close();
    } catch {
      setError('디데이 설정을 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="디데이 설정"
      close={close}
      locked={busy}
      dirty={
        name !== data.name ||
        firstDay !== data.firstDay ||
        includeFirstDay !== data.includeFirstDay ||
        anniversaryReminder !== data.anniversaryReminder
      }
      headerLeftIcon={X}
      headerRight={
        <IconButton label="디데이 저장" icon={Check} disabled={busy} color={colors.primary} onPress={() => void submit()} />
      }
      footer={
        <View style={styles.feedback}>
          {!!error && <Notice text={error} error />}
          <Button title="저장" disabled={busy} onPress={() => void submit()} />
        </View>
      }
    >
      <Field label="우리 이름" value={name} onChangeText={setName} maxLength={40} placeholder="예: 현산 ❤️ 기연" />
      <Field
        label="처음 만난 날"
        value={firstDay}
        onChangeText={(value) => {
          setDate(dateInput(value));
          setError('');
        }}
        keyboardType="number-pad"
        maxLength={10}
        placeholder={today}
      />
      <SwitchRow label="사귄 당일을 1일로 계산하기" enabled={includeFirstDay} onChange={countFirst} />
      {reminderSupported && <SwitchRow label="기념일 알림 받기" enabled={anniversaryReminder} onChange={notify} />}
    </Sheet>
  );
}

export function BubbleEditor({
  value,
  close,
  save,
}: {
  value: string;
  close: () => void;
  save: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await save(text.trim().slice(0, bubbleMaxLength));
      close();
    } catch {
      setError('한마디를 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="말풍선 한마디"
      close={close}
      locked={busy}
      dirty={text !== value}
      headerLeftIcon={X}
      headerRight={
        <IconButton label="한마디 저장" icon={Check} disabled={busy} color={colors.primary} onPress={() => void submit()} />
      }
      footer={
        <View style={styles.feedback}>
          {!!error && <Notice text={error} error />}
          <Button title="저장" disabled={busy} onPress={() => void submit()} />
        </View>
      }
    >
      <Field
        label={`캐릭터 말풍선 (${text.length}/${bubbleMaxLength}자)`}
        value={text}
        onChangeText={(next) => setText(next.slice(0, bubbleMaxLength))}
        maxLength={bubbleMaxLength}
        placeholder="최대 20자로 오늘의 한마디를 남겨요"
      />
      <Text style={ui.muted}>비워 두고 저장하면 기본 안내 문구가 표시돼요.</Text>
    </Sheet>
  );
}

export function NameEditor({
  name,
  close,
  save,
}: {
  name: string;
  close: () => void;
  save: (value: string) => Promise<void>;
}) {
  const [text, setText] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!text.trim()) {
      setError('이름을 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      await save(text.trim());
      close();
    } catch {
      setError('이름을 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="내 프로필"
      close={close}
      locked={busy}
      dirty={text !== name}
      headerLeftIcon={X}
      headerRight={
        <IconButton label="이름 저장" icon={Check} disabled={busy} color={colors.ink} onPress={() => void submit()} />
      }
      footer={error ? <Notice text={error} error /> : undefined}
    >
      <Field
        label="이름"
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError('');
        }}
        maxLength={30}
        style={styles.profileInput}
      />
    </Sheet>
  );
}

export function SupportDraft({ close }: { close: () => void }) {
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  async function copy() {
    try {
      if (!(await setStringAsync(message.trim()))) throw new Error('Clipboard unavailable');
      setFeedback('문의 내용을 복사했어요.');
    } catch {
      setFeedback('문의 내용을 복사할 수 없어요.');
    }
  }

  return (
    <Sheet title="문의하기" close={close} dirty={!!message.trim()}>
      <Notice text="문의 내용을 작성해 복사할 수 있어요." />
      <Field
        label="문의 내용"
        multiline
        value={message}
        onChangeText={(value) => {
          setMessage(value);
          setFeedback('');
        }}
      />
      {!!feedback && <Notice text={feedback} />}
      <Button title="문의 내용 복사" onPress={() => void copy()} disabled={!message.trim()} />
    </Sheet>
  );
}

export function SettingsSheet({
  active,
  close,
  onOpenRelationship,
  onOpenColors,
  onSwitchProfile,
}: {
  active: PersonIndex;
  close: () => void;
  onOpenRelationship: () => void;
  onOpenColors: () => void;
  onSwitchProfile: () => void;
}) {
  return (
    <Sheet title="설정" close={close}>
      <SettingsRow title="디데이 설정" open={onOpenRelationship} />
      <SettingsRow title="상징 색상 변경" open={onOpenColors} />
      <SettingsRow
        title={active === 1 ? '파트너 프로필로 전환' : '내 프로필로 전환'}
        last
        open={onSwitchProfile}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  feedback: { gap: 6 },
  profileInput: {
    backgroundColor: '#FFF8FA',
    borderColor: '#5C3042',
    borderRadius: 16,
    fontSize: 16,
  },
  settingsRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  settingsRowLast: { borderBottomWidth: 0 },
});
