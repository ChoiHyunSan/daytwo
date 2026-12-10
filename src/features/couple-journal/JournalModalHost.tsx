import { reminderSupported, requestReminders } from '../../services/reminders/reminders';
import type { DaylogEntry } from '../../shared/domain/model';
import { AvatarDressing } from '../avatar/AvatarDressing';
import { ScheduleEditor } from './CoupleLists';
import { JournalSearch } from './JournalSearch';
import {
  BubbleEditor, NameEditor, RelationshipEditor, SettingsSheet, SupportDraft,
} from './JournalSheets';
import { MemoBoard } from './MemoBoard';
import { PhotoComposer } from './PhotoComposer';
import { PhotoDetail } from './PhotoDetail';
import { QuickMemoEditor } from './QuickMemoEditor';
import { SymbolColorEditor } from './SymbolColorEditor';
import type {
  CoupleJournal, MemoNote, PersonIndex, Schedule, SearchScope, SymbolColors, WidgetSize,
} from './coupleJournal';

export type Panel =
  | 'relationship'
  | 'bubble'
  | 'profile'
  | 'wardrobe'
  | 'memoBoard'
  | 'memo'
  | 'colors'
  | 'settings'
  | 'help';

export function JournalModalHost({
  data,
  today,
  panel,
  setPanel,
  schedule,
  setSchedule,
  viewing,
  setViewing,
  composing,
  setComposing,
  searchScope,
  setSearchScope,
  memoCategory,
  setMemoCategory,
  memoDraft,
  memoCreateCategory,
  memoFromBoard,
  partner,
  currentName,
  symbolColors,
  records,
  detailEntries,
  relativeOwner,
  update,
  onError,
  onOpenMemoEditor,
  onFocusCalendarDate,
  onOpenAuthor,
  onToggleMemoItem,
  onToggleMemoCollapse,
  onAddMemoCategory,
  onDeleteMemoCategory,
  onDropReorderMemo,
  onSetMemoSize,
  onToggleMemoPin,
  onSaveMemo,
  onDeleteMemo,
  onSaveComment,
  onDeleteComment,
  onSavePhoto,
  onErasePhoto,
}: {
  data: CoupleJournal;
  today: string;
  panel?: Panel;
  setPanel: (panel?: Panel) => void;
  schedule?: Schedule;
  setSchedule: (schedule?: Schedule) => void;
  viewing?: { id: string; index: number; reply?: boolean };
  setViewing: (viewing?: { id: string; index: number; reply?: boolean }) => void;
  composing?: { entry?: DaylogEntry };
  setComposing: (composing?: { entry?: DaylogEntry }) => void;
  searchScope?: SearchScope;
  setSearchScope: (scope?: SearchScope) => void;
  memoCategory: string;
  setMemoCategory: (category: string) => void;
  memoDraft?: MemoNote;
  memoCreateCategory?: string;
  memoFromBoard: boolean;
  partner: PersonIndex;
  currentName: string;
  symbolColors: SymbolColors;
  records: DaylogEntry[];
  detailEntries: DaylogEntry[];
  relativeOwner: (owner: Schedule['owner']) => Schedule['owner'];
  update: (transform: (current: CoupleJournal) => CoupleJournal) => Promise<void>;
  onError: (message: string) => void;
  onOpenMemoEditor: (memo?: MemoNote, fromBoard?: boolean, category?: string) => void;
  onFocusCalendarDate: (date: string) => void;
  onOpenAuthor: (authorIndex: PersonIndex) => void;
  onToggleMemoItem: (memoId: string, itemId: string) => void;
  onToggleMemoCollapse: (memoId: string) => void;
  onAddMemoCategory: (name: string) => void;
  onDeleteMemoCategory: (name: string) => void;
  onDropReorderMemo: (draggedId: string, targetId: string, category: string) => void;
  onSetMemoSize: (memoId: string, size: WidgetSize) => void;
  onToggleMemoPin: (memoId: string) => void;
  onSaveMemo: (memo: MemoNote, files: Record<string, string>) => Promise<void>;
  onDeleteMemo: (memoId: string) => Promise<void>;
  onSaveComment: (entryId: string, note: string, id?: string) => Promise<void>;
  onDeleteComment: (entryId: string, id: string) => Promise<void>;
  onSavePhoto: (entry: DaylogEntry, files: Record<string, string>) => Promise<void>;
  onErasePhoto: (entry: DaylogEntry) => Promise<void>;
}) {
  return (
    <>
      {panel === 'relationship' && (
        <RelationshipEditor
          data={data}
          today={today}
          close={() => setPanel(undefined)}
          save={(next) => update((old) => ({ ...old, ...next }))}
        />
      )}

      {panel === 'bubble' && (
        <BubbleEditor
          value={data.bubbles?.[data.active] ?? ''}
          close={() => setPanel(undefined)}
          save={(text) =>
            update((old) => {
              const bubbles: [string, string] = [...(old.bubbles ?? ['', ''])];
              bubbles[old.active] = text;
              return { ...old, bubbles };
            })
          }
        />
      )}

      {panel === 'settings' && (
        <SettingsSheet
          active={data.active}
          close={() => setPanel(undefined)}
          onOpenRelationship={() => setPanel('relationship')}
          onOpenColors={() => setPanel('colors')}
          onSwitchProfile={() => {
            void update((old) => ({ ...old, active: old.active === 0 ? 1 : 0 }))
              .then(() => setPanel(undefined))
              .catch(() => onError('프로필을 전환할 수 없어요.'));
          }}
        />
      )}

      {panel === 'help' && <SupportDraft close={() => setPanel(undefined)} />}

      {panel === 'colors' && (
        <SymbolColorEditor
          value={symbolColors}
          active={data.active}
          close={() => setPanel(undefined)}
          save={(nextColors) => update((old) => ({ ...old, symbolColors: nextColors }))}
        />
      )}

      {panel === 'profile' && (
        <NameEditor
          name={data.names[data.active]}
          close={() => setPanel(undefined)}
          save={(name) =>
            update((old) => {
              const names: [string, string] = [...old.names];
              names[old.active] = name;
              return { ...old, names };
            })
          }
        />
      )}

      {panel === 'memoBoard' && (
        <MemoBoard
          memos={data.memos}
          categories={data.memoCategories ?? []}
          selectedCategory={memoCategory}
          setSelectedCategory={setMemoCategory}
          onAddCategory={onAddMemoCategory}
          onDeleteCategory={onDeleteMemoCategory}
          onOpenMemo={(memo) => onOpenMemoEditor(memo, true, memo.category)}
          onCreateMemo={(category) => onOpenMemoEditor(undefined, true, category)}
          onToggleItem={onToggleMemoItem}
          onToggleCollapse={onToggleMemoCollapse}
          onDropReorder={onDropReorderMemo}
          onResize={onSetMemoSize}
          onTogglePin={onToggleMemoPin}
          onDeleteMemo={(memoId) => void onDeleteMemo(memoId).catch(() => onError('메모를 삭제할 수 없어요.'))}
          close={() => setPanel(undefined)}
        />
      )}

      {panel === 'memo' && (
        <QuickMemoEditor
          memo={memoDraft}
          defaultCategory={memoCreateCategory}
          categories={data.memoCategories ?? []}
          media={data.media}
          onAddCategory={onAddMemoCategory}
          close={() => setPanel(memoFromBoard ? 'memoBoard' : undefined)}
          save={onSaveMemo}
          erase={onDeleteMemo}
        />
      )}

      {schedule && (
        <ScheduleEditor
          item={{ ...schedule, owner: relativeOwner(schedule.owner) }}
          palette={[symbolColors[data.active], symbolColors[partner], symbolColors[2]]}
          close={() => setSchedule(undefined)}
          save={async (item) => {
            if (item.reminder && reminderSupported && !(await requestReminders())) {
              throw new Error('기기의 알림 권한을 허용해 주세요.');
            }
            await update((old) => ({
              ...old,
              schedules: [...old.schedules.filter(({ id }) => id !== item.id), { ...item, owner: relativeOwner(item.owner) }],
            }));
          }}
          erase={(id) => update((old) => ({ ...old, schedules: old.schedules.filter((item) => item.id !== id) }))}
        />
      )}

      {panel === 'wardrobe' && (
        <AvatarDressing
          name={currentName}
          initialSide={data.active === 0 ? 'male' : 'female'}
          outfitSet={data.outfitSets?.[data.active]}
          close={() => setPanel(undefined)}
          save={(nextSet) =>
            update((old) => ({
              ...old,
              outfitSets: { ...old.outfitSets, [old.active]: nextSet },
            }))
          }
        />
      )}

      {searchScope && (
        <JournalSearch
          scope={searchScope}
          history={data.searchHistory?.[searchScope] ?? []}
          saveHistory={(terms) => {
            void update((old) => ({ ...old, searchHistory: { ...old.searchHistory, [searchScope]: terms } })).catch(() =>
              onError('검색 기록을 저장할 수 없어요.'),
            );
          }}
          close={() => setSearchScope(undefined)}
          items={
            searchScope === 'calendar'
              ? [...data.schedules]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((item) => ({
                    ...item,
                    category: relativeOwner(item.owner),
                    color: symbolColors[item.owner],
                    open: () => {
                      setSearchScope(undefined);
                      onFocusCalendarDate(item.date);
                    },
                  }))
              : records.map((entry) => {
                  const author = data.authors[entry.id] ?? 0;
                  return {
                    ...entry,
                    category: relativeOwner(author),
                    color: symbolColors[author],
                    open: () => {
                      setSearchScope(undefined);
                      setViewing({ id: entry.id, index: 0 });
                    },
                  };
                })
          }
        />
      )}

      {viewing && !composing && records.some((r) => r.id === viewing.id) && (
        <PhotoDetail
          key={viewing.id}
          entries={detailEntries}
          initialId={viewing.id}
          initialIndex={viewing.index}
          media={data.media}
          authors={data.authors}
          symbolColors={symbolColors}
          commentsMap={data.comments}
          names={data.names}
          active={data.active}
          startReply={viewing.reply}
          close={() => setViewing(undefined)}
          edit={(entry, index) => {
            setViewing({ id: entry.id, index });
            setComposing({ entry });
          }}
          saveComment={onSaveComment}
          deleteComment={onDeleteComment}
          erase={onErasePhoto}
          openAuthor={onOpenAuthor}
        />
      )}

      {composing && (
        <PhotoComposer
          entry={composing.entry}
          today={today}
          media={data.media}
          close={() => setComposing(undefined)}
          save={onSavePhoto}
          erase={() => (composing.entry ? onErasePhoto(composing.entry) : Promise.resolve())}
        />
      )}
    </>
  );
}
