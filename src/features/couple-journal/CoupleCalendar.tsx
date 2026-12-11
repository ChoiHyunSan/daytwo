import { ChevronDown, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { defaultSymbolColors, symbolPalette, type Schedule, type SymbolColors } from './coupleJournal';
import { koreanHolidays, weekdayOf } from '../../shared/domain/holidays';
import { calendarMonth, shiftMonth, timeLabel } from '../../shared/domain/model';
import { hapticLight, hapticMedium } from '../../shared/ui/haptics';
import { colors, fonts, IconButton, touchTarget, ui, useLayout } from '../../shared/ui/ui';
import { CoupleDatePicker, firstCalendarDate as firstDate, lastCalendarDate as lastDate } from './CoupleDatePicker';

const week = ['일', '월', '화', '수', '목', '금', '토'];
const fullWeek = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const tapeHeight = 14;

function fullDateHeader(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일 ${fullWeek[weekdayOf(date)]}`;
}

function weekTapes(days: string[], schedules: Schedule[]) {
  const first = days[0];
  const last = days[days.length - 1];
  const schedulesInWeek = schedules
    .filter((item) => item.date <= last && item.endDate >= first)
    .sort((a, b) => a.date.localeCompare(b.date) || b.endDate.localeCompare(a.endDate) || a.id.localeCompare(b.id));
  const laneEnds: number[] = [];
  return schedulesInWeek.map((item) => {
    const start = item.date <= first ? 0 : days.indexOf(item.date);
    const end = item.endDate >= last ? days.length - 1 : days.indexOf(item.endDate);
    const availableLane = laneEnds.findIndex((previousEnd) => previousEnd < start);
    const lane = availableLane < 0 ? laneEnds.length : availableLane;
    laneEnds[lane] = end;
    return { item, start, end, lane, fromPrevious: item.date < first, toNext: item.endDate > last };
  });
}

export function CoupleCalendar({
  today,
  initialDate,
  schedules,
  palette = defaultSymbolColors,
  add,
  edit,
}: {
  today: string;
  initialDate?: string;
  schedules: Schedule[];
  palette?: SymbolColors;
  add: (date: string) => void;
  edit: (item: Schedule) => void;
}) {
  const { columns, height, width } = useLayout();
  const [selected, setSelected] = useState(initialDate ?? today);
  const [showAgenda, setShowAgenda] = useState(!!initialDate);
  const [picking, setPicking] = useState(false);
  const current = selected.slice(0, 7) + '-01';
  const year = Number(current.slice(0, 4));
  const month = Number(current.slice(5, 7));
  const days = useMemo(() => calendarMonth(current), [current]);
  const weeks = Math.ceil((weekdayOf(current) + new Date(Date.UTC(year, month, 0)).getUTCDate()) / 7);
  const referenceScale = Math.min(1.05, width / 412);
  const titleInset = height >= 700 ? 12 : 6;
  const dayHeight = Math.max(
    touchTarget,
    Math.min((columns ? 72 : 106) * referenceScale, (height - (columns ? 128 : 300) * referenceScale - titleInset) / weeks),
  );
  const previous = shiftMonth(current, -1);
  const next = shiftMonth(current, 1);
  const entries = schedules
    .filter((item) => item.date <= selected && selected <= item.endDate)
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));
  const holidayName = (date: string) => koreanHolidays(Number(date.slice(0, 4))).get(date);

  function showMonth(date: string) {
    if (date >= firstDate && date <= lastDate) {
      setSelected(date.slice(0, 7) === today.slice(0, 7) ? today : date);
      setShowAgenda(false);
    }
  }

  const monthNav = useRef({ previous, next, showMonth });
  monthNav.current = { previous, next, showMonth };

  const monthSwipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) =>
          numberActiveTouches === 1 && Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.4,
        onPanResponderRelease: (_, { dx, dy }) => {
          if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            const target = dx < 0 ? monthNav.current.next : monthNav.current.previous;
            if (target >= firstDate && target <= lastDate) {
              hapticLight();
              monthNav.current.showMonth(target);
            }
          }
        },
      }),
    [],
  );

  const grid = (
    <View style={columns && ui.grow} {...monthSwipe.panHandlers}>
      <Text style={styles.year}>{year}년</Text>
      <View style={[styles.monthLine, styles.monthHeader, { paddingTop: titleInset }]} testID="calendar-month-header">
        <IconButton icon={ChevronLeft} label="이전 달" disabled={previous < firstDate} onPress={() => showMonth(previous)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="연도와 월 선택"
          onPress={() => setPicking(true)}
          style={({ pressed }) => [styles.monthTrigger, pressed && ui.pressed]}
        >
          <View style={styles.monthTitle} testID="calendar-month-title">
            <View style={styles.monthValue}>
              <Text style={[styles.month, styles.number]}>{month}</Text>
              <Text style={styles.month}>월</Text>
            </View>
          </View>
          <ChevronDown size={15} color={colors.ink} />
        </Pressable>
        <IconButton icon={ChevronRight} label="다음 달" disabled={next > lastDate} onPress={() => showMonth(next)} />
      </View>

      <View style={[styles.week, styles.weekBanner]}>
        {week.map((name, index) => (
          <Text key={name} style={[styles.weekday, index === 0 && styles.holiday, index === 6 && styles.saturday]}>
            {name}
          </Text>
        ))}
      </View>

      {Array.from({ length: weeks }, (_, index) => {
        const dates = days.slice(index * 7, index * 7 + 7);
        const tapes = weekTapes(dates, schedules);
        const visibleLanes = Math.max(1, Math.min(3, Math.floor((dayHeight - 32) / tapeHeight)));
        const overflow = tapes.filter(({ lane }) => lane >= visibleLanes);
        return (
          <View key={dates[0]} style={[styles.week, styles.weekLine]}>
            {dates.map((date, weekday) => {
              const holiday = holidayName(date);
              const disabled = date < firstDate || date > lastDate;
              const active = showAgenda && date === selected;
              const isToday = date === today;
              const items = schedules.filter((item) => item.date <= date && date <= item.endDate);
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={date}
                  accessibilityHint={[holiday, ...items.map((item) => item.title)].filter(Boolean).join(', ')}
                  accessibilityState={{ selected: active, disabled }}
                  disabled={disabled}
                  onPress={() => {
                    if (active) {
                      hapticLight();
                      add(date);
                    } else {
                      setSelected(date);
                      setShowAgenda(true);
                    }
                  }}
                  onLongPress={() => {
                    hapticMedium();
                    setSelected(date);
                    add(date);
                  }}
                  delayLongPress={450}
                  style={({ pressed }) => [styles.day, { minHeight: dayHeight }, pressed && ui.pressed]}
                >
                  <View style={[styles.dayNumber, isToday && !active && styles.dayToday, active && styles.daySelected]}>
                    <Text
                      style={[
                        styles.dayText,
                        !date.startsWith(current.slice(0, 7)) && styles.outside,
                        (holiday || weekday === 0) && styles.holiday,
                        !holiday && weekday === 6 && styles.saturday,
                        active && styles.daySelectedText,
                      ]}
                    >
                      {Number(date.slice(8))}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            <View pointerEvents="box-none" style={styles.tapes}>
              {tapes
                .filter(({ lane }) => lane < visibleLanes)
                .map(({ item, start, end, lane, fromPrevious, toNext }) => (
                  <View
                    key={item.id}
                    pointerEvents="box-none"
                    style={[
                      styles.tapeSlot,
                      {
                        left: `${(start * 100) / 7}%`,
                        width: `${((end - start + 1) * 100) / 7}%`,
                        top: lane * tapeHeight,
                        paddingLeft: fromPrevious ? 0 : 1.5,
                        paddingRight: toNext ? 0 : 1.5,
                      },
                    ]}
                  >
                    <Pressable
                      testID="schedule-tape"
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title} 일정 열기`}
                      onPress={() => edit(item)}
                      style={({ pressed }) => [
                        styles.tape,
                        { backgroundColor: symbolPalette[palette[item.owner]]?.fill },
                        pressed && ui.dim,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={[styles.mark, { color: symbolPalette[palette[item.owner]]?.ink }]}
                      >
                        {item.title}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              {overflow.length > 0 && dayHeight >= 96 && (
                <Text pointerEvents="none" style={[styles.overflow, { top: visibleLanes * tapeHeight }]}>
                  +{overflow.length}
                </Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );

  const agenda = (
    <View style={[styles.agenda, columns && ui.grow]}>
      <View style={styles.monthLine}>
        <IconButton label="선택일 일정 닫기" icon={X} onPress={() => setShowAgenda(false)} />
        <View style={ui.grow}>
          <Text numberOfLines={1} ellipsizeMode="tail" style={ui.label}>
            {fullDateHeader(selected)}
          </Text>
          {holidayName(selected) && (
            <Text numberOfLines={1} style={[ui.muted, styles.holiday]}>
              {holidayName(selected)}
            </Text>
          )}
        </View>
        <IconButton label="선택일 일정 추가" icon={Plus} onPress={() => add(selected)} />
      </View>
      {entries.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={item.title}
          onPress={() => edit(item)}
          style={({ pressed }) => [styles.agendaRow, pressed && ui.pressed]}
        >
          <View style={[styles.dot, { backgroundColor: symbolPalette[palette[item.owner]]?.fill, borderColor: symbolPalette[palette[item.owner]]?.ink }]} />
          <View style={ui.grow}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={ui.label}>
              {item.title}
            </Text>
            <Text numberOfLines={1} ellipsizeMode="tail" style={ui.muted}>
              {item.allDay ? '종일' : `${timeLabel(item.start)} – ${timeLabel(item.end)}`}
              {item.location ? ` · ${item.location}` : ''}
            </Text>
          </View>
          <ChevronRight size={16} color={colors.muted} />
        </Pressable>
      ))}
      {!entries.length && <Text style={[ui.muted, styles.emptyAgenda]}>이 날의 일정이 없어요.</Text>}
    </View>
  );

  return (
    <View style={ui.grow}>
      <ScrollView contentContainerStyle={[styles.page, columns && showAgenda && styles.columns]}>
        {grid}
        {showAgenda && agenda}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="일정 추가"
        onPress={() => add(selected)}
        style={({ pressed }) => [styles.add, pressed && ui.primaryPressed]}
      >
        <Plus size={22} color={colors.white} strokeWidth={2} />
      </Pressable>
      {picking && (
        <CoupleDatePicker
          title="연도와 월 선택"
          date={selected}
          monthOnly
          close={() => setPicking(false)}
          choose={(value) => {
            showMonth(value);
            setPicking(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 14, paddingBottom: 80 },
  columns: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  monthLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  monthHeader: { paddingBottom: 8, minHeight: 60 },
  monthTrigger: { flexShrink: 1, minHeight: touchTarget, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  monthTitle: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6 },
  monthValue: { flexDirection: 'row', alignItems: 'center' },
  year: { ...ui.label, fontSize: 15, lineHeight: 22, marginLeft: 14 },
  month: { color: colors.headline, fontFamily: fonts.strong, fontSize: 28, lineHeight: 40, letterSpacing: -0.3 },
  number: { fontFamily: fonts.number, letterSpacing: 0 },
  week: { flexDirection: 'row' },
  weekBanner: { borderRadius: 15, backgroundColor: '#FFE5F0', marginHorizontal: 4, marginBottom: 4 },
  weekLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  weekday: { ...ui.muted, flex: 1, textAlign: 'center', paddingVertical: 6, fontFamily: fonts.strong },
  holiday: { color: colors.danger },
  saturday: { color: '#145FBE' },
  outside: { color: '#B8B0B4' },
  day: { flex: 1, minHeight: touchTarget, minWidth: 0, paddingVertical: 2, alignItems: 'center' },
  dayText: { fontFamily: fonts.strong, fontSize: 13, lineHeight: 18, color: colors.ink },
  add: {
    position: 'absolute', right: 18, bottom: 16, width: 48, height: 48, borderRadius: 24,
    backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center',
    boxShadow: '0px 3px 10px rgba(179, 40, 89, 0.28)',
  },
  dayNumber: { minWidth: 25, minHeight: 25, justifyContent: 'center', alignItems: 'center', borderRadius: 13 },
  dayToday: { backgroundColor: '#FFF0F6', borderWidth: 1, borderColor: '#E9B7C9' },
  daySelected: { backgroundColor: colors.primary },
  daySelectedText: { color: colors.white },
  tapes: { position: 'absolute', left: 0, right: 0, top: 29, bottom: 0 },
  tapeSlot: { position: 'absolute', height: tapeHeight - 2 },
  tape: { flex: 1, justifyContent: 'center', paddingHorizontal: 3, borderRadius: 0 },
  mark: { fontSize: 9.5, fontFamily: fonts.strong, lineHeight: 11.5, letterSpacing: -0.25, includeFontPadding: false, textAlign: 'center' },
  overflow: { position: 'absolute', right: 4, ...ui.muted, fontSize: 10, lineHeight: 13 },
  agenda: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingTop: 8,
    marginTop: 10,
    backgroundColor: colors.white,
  },
  agendaRow: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget, gap: 10, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 10 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, flexShrink: 0 },
  emptyAgenda: { paddingHorizontal: 14, paddingVertical: 10 },
});
