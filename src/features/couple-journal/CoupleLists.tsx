import { randomUUID } from 'expo-crypto';
import { Bell, CalendarDays, Check, ChevronRight, ClipboardList, Clock, HelpCircle, Trash2, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { defaultSymbolColors, scheduleOwners, symbolPalette, type Schedule, type SymbolColors } from './coupleJournal';
import { CoupleDatePicker } from './CoupleDatePicker';
import { weekdayOf } from '../../shared/domain/holidays';
import { shortDateLabel, timeLabel, validDate } from '../../shared/domain/model';
import { Button, colors, Field, fonts, IconButton, Notice, Sheet, SwitchRow, touchTarget, ui, useLayout } from '../../shared/ui/ui';

const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

export function ScheduleEditor({
  item,
  palette = defaultSymbolColors,
  save,
  erase,
  close,
}: {
  item: Schedule;
  palette?: SymbolColors;
  save: (item: Schedule) => Promise<void>;
  erase: (id: string) => Promise<void>;
  close: () => void;
}) {
  const [draft, setDraft] = useState(item);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [confirm, setConfirm] = useState(false);
  const { width } = useLayout();
  const [picking, setPicking] = useState<'date' | 'endDate'>();
  const dateColumns = width >= 355;

  function set<K extends keyof Schedule>(key: K, value: Schedule[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setProblem('');
  }

  async function complete(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      close();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : '일정을 저장할 수 없어요.');
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    const title = draft.title.trim();
    if (!title) {
      setProblem('일정 이름을 입력해 주세요.');
      return;
    }
    if (!validDate(draft.date) || !validDate(draft.endDate) || draft.endDate < draft.date) {
      setProblem('시작일과 종료일을 확인해 주세요.');
      return;
    }
    if (
      !draft.allDay &&
      (!validTime(draft.start) || !validTime(draft.end) || (draft.date === draft.endDate && draft.end <= draft.start))
    ) {
      setProblem('시간을 HH:MM 형식으로 입력하고 시작·종료 순서를 확인해 주세요.');
      return;
    }
    void complete(() =>
      save({
        ...draft,
        id: item.id || randomUUID(),
        title,
        note: draft.note.trim(),
      }),
    );
  }

  if (picking) {
    return (
      <CoupleDatePicker
        title={picking === 'date' ? '시작일 선택' : '종료일 선택'}
        date={draft[picking]}
        minimum={picking === 'endDate' ? draft.date : undefined}
        close={() => setPicking(undefined)}
        choose={(date) => {
          setDraft((current) =>
            picking === 'endDate'
              ? { ...current, endDate: date }
              : { ...current, date, endDate: current.date === current.endDate || date > current.endDate ? date : current.endDate },
          );
          setProblem('');
          setPicking(undefined);
        }}
      />
    );
  }

  const formatDate = (date: string) => `${shortDateLabel(date)}(${weekdays[weekdayOf(date)]})`;

  const dateButton = (label: string, field: 'date' | 'endDate') => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} 선택`}
      onPress={() => setPicking(field)}
      style={({ pressed }) => [styles.dateButton, pressed && ui.pressed]}
    >
      <View style={ui.grow}>
        <Text style={styles.dateHint}>{label}</Text>
        <Text numberOfLines={1} style={styles.dateValue}>{formatDate(draft[field])}</Text>
        {!draft.allDay && (
          <Text numberOfLines={1} style={styles.timePreview}>
            {timeLabel(field === 'date' ? draft.start : draft.end)}
          </Text>
        )}
      </View>
      <CalendarDays size={16} color={colors.muted} />
    </Pressable>
  );

  return (
    <Sheet
      title={item.id ? '일정 편집' : '일정 추가'}
      close={close}
      locked={busy}
      dirty={JSON.stringify(draft) !== JSON.stringify(item)}
      unsavedMessage="지금 닫으면 입력한 일정 정보가 저장되지 않아요"
      headerLeftIcon={X}
      headerRight={
        <IconButton label="일정 저장" icon={Check} disabled={busy} color={colors.primary} onPress={submit} />
      }
      footer={problem ? <Notice text={problem} error /> : undefined}
    >
      <TextInput
        accessibilityLabel="일정 이름"
        placeholder="일정을 입력하세요."
        placeholderTextColor={colors.muted}
        value={draft.title}
        onChangeText={(value) => set('title', value)}
        maxLength={100}
        style={styles.titleInput}
      />

      <View style={styles.rowSection}>
        <View style={styles.iconRow}>
          <Clock size={16} color={colors.subInk} />
          <View style={ui.grow}>
            <SwitchRow label="종일" enabled={draft.allDay} onChange={(value) => set('allDay', value)} />
          </View>
        </View>

        <View style={[styles.dates, dateColumns && styles.dateColumns]}>
          <View style={[styles.dateCol, dateColumns && ui.grow]}>
            {dateButton('시작일', 'date')}
            {!draft.allDay && (
              <Field
                label="시작 시간"
                value={draft.start}
                onChangeText={(value) => set('start', value)}
                placeholder="18:00"
                maxLength={5}
              />
            )}
          </View>
          {dateColumns && (
            <View style={styles.arrowMid}>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          )}
          <View style={[styles.dateCol, dateColumns && ui.grow]}>
            {dateButton('종료일', 'endDate')}
            {!draft.allDay && (
              <Field
                label="종료 시간"
                value={draft.end}
                onChangeText={(value) => set('end', value)}
                placeholder="19:00"
                maxLength={5}
              />
            )}
          </View>
        </View>
      </View>

      <View style={styles.rowSection}>
        <View style={styles.sectionHeader}>
          <ClipboardList size={16} color={colors.subInk} />
          <Text style={styles.sectionLabel}>메모</Text>
        </View>
        <TextInput
          accessibilityLabel="메모"
          placeholder="메모를 입력하세요."
          placeholderTextColor={colors.muted}
          value={draft.note}
          onChangeText={(value) => set('note', value)}
          maxLength={1000}
          multiline
          style={[ui.input, styles.noteInput]}
        />
      </View>

      <View style={styles.rowSection}>
        <View style={styles.iconRow}>
          <Bell size={16} color={colors.subInk} />
          <View style={ui.grow}>
            <SwitchRow label="알림" enabled={draft.reminder} onChange={(value) => set('reminder', value)} />
          </View>
        </View>
      </View>

      <View style={styles.rowSection}>
        <View style={styles.sectionHeader}>
          <Users size={16} color={colors.subInk} />
          <Text style={styles.sectionLabel}>누구 일정인가요?</Text>
        </View>
        <View style={styles.ownerOptions}>
          {scheduleOwners.map((owner, index) => {
            const selected = index === draft.owner;
            const dotColor = symbolPalette[palette[index]]?.fill ?? colors.header;
            return (
              <Pressable
                key={owner}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => set('owner', index as Schedule['owner'])}
                style={({ pressed }) => [
                  styles.ownerBtn,
                  selected && styles.ownerBtnSelected,
                  pressed && ui.pressed,
                ]}
              >
                <View style={[styles.ownerDot, { backgroundColor: dotColor }]} />
                <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.ownerText, selected && styles.ownerTextSelected]}>
                  {owner}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.colorTip}>
          <HelpCircle size={15} color={colors.subInk} />
          <Text style={styles.colorTipText}>색상은 [프로필 탭]에서 변경 가능해요.</Text>
        </View>
      </View>

      {!!item.id && (
        confirm ? (
          <View style={styles.deleteCard}>
            <View style={styles.deleteIcon}>
              <Trash2 size={24} color={colors.danger} />
            </View>
            <Text style={[ui.label, ui.center]}>이 일정을 삭제할까요?</Text>
            <View style={styles.deleteActions}>
              <Button title="삭제" variant="danger" disabled={busy} onPress={() => void complete(() => erase(item.id))} />
              <Button title="취소" variant="outline" onPress={() => setConfirm(false)} />
            </View>
          </View>
        ) : (
          <Button title="일정 삭제" icon={Trash2} variant="danger" onPress={() => setConfirm(true)} />
        )
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  titleInput: {
    fontFamily: fonts.strong,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.25,
    color: colors.ink,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowSection: {
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabel: {
    fontFamily: fonts.strong,
    fontSize: 14,
    color: colors.subInk,
    letterSpacing: -0.2,
  },
  dates: { gap: 8 },
  dateColumns: { flexDirection: 'row', alignItems: 'flex-start' },
  dateCol: { gap: 8 },
  arrowMid: {
    paddingTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: colors.paper,
  },
  dateHint: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.muted,
  },
  dateValue: {
    fontFamily: fonts.strong,
    fontSize: 14,
    color: colors.ink,
    letterSpacing: -0.2,
  },
  timePreview: {
    fontFamily: fonts.strong,
    fontSize: 15,
    color: colors.primary,
    marginTop: 2,
  },
  noteInput: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  ownerOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  ownerBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  ownerBtnSelected: {
    borderColor: colors.primary,
    backgroundColor: '#FFE6F0',
  },
  ownerDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#00000022',
    flexShrink: 0,
  },
  ownerText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    color: colors.subInk,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  ownerTextSelected: {
    color: colors.primary,
  },
  colorTip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingTop: 4,
  },
  colorTipText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.subInk,
    letterSpacing: -0.15,
  },
  deleteCard: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F3C7CC',
    backgroundColor: '#FFF7F8',
    gap: 10,
  },
  deleteIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FDE8EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActions: {
    flexDirection: 'row',
    gap: 10,
  },
});
