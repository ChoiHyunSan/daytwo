import { randomUUID } from 'expo-crypto';
import {
  Check, Image as ImageIcon, Italic, Plus, SquareCheck, Trash2, Type, Underline, X,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { removeAsset } from '../../services/media/media';
import { Button, colors, fonts, IconButton, Notice, Sheet, SwitchRow, ui } from '../../shared/ui/ui';
import {
  memoBackgrounds, memoFontSizes, memoTextColors, type MemoBackground, type MemoCheckItem, type MemoNote, type MemoTextColor,
} from './coupleJournal';
import { PhotoMedia } from './CouplePhotos';

export function QuickMemoEditor({
  memo,
  defaultCategory,
  categories,
  media,
  onAddCategory,
  close,
  save,
  erase,
}: {
  memo?: MemoNote;
  defaultCategory?: string;
  categories: string[];
  media: Record<string, string>;
  onAddCategory: (name: string) => void;
  close: () => void;
  save: (memo: MemoNote, files: Record<string, string>) => Promise<void>;
  erase?: (id: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(memo?.title ?? '');
  const [body, setBody] = useState(memo?.body ?? '');
  const [category, setCategory] = useState<string | undefined>(memo?.category ?? defaultCategory);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [pinned, setPinned] = useState(memo?.pinned ?? false);
  const [background, setBackground] = useState<MemoBackground>(memo?.background ?? '#FFFFFF');
  const [textColor, setTextColor] = useState<MemoTextColor>(memo?.textColor ?? '#000000');
  const [openMenu, setOpenMenu] = useState<'fontSize' | 'background' | 'text' | null>(null);
  const [checklist, setChecklist] = useState(memo?.checklist ?? false);
  const [items, setItems] = useState<MemoCheckItem[]>(memo?.items ?? []);
  const [images, setImages] = useState<string[]>(memo?.images ?? []);
  const [files] = useState<Record<string, string>>({});
  const [format, setFormat] = useState({
    bold: memo?.bold ?? false,
    underline: memo?.underline ?? false,
    italic: memo?.italic ?? false,
    fontSize: memo?.fontSize ?? 15,
  });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const bodyInputRef = useRef<TextInput>(null);
  const itemRefs = useRef<Record<string, TextInput | null>>({});

  const dirty =
    title !== (memo?.title ?? '') ||
    body !== (memo?.body ?? '') ||
    (category ?? '') !== (memo?.category ?? defaultCategory ?? '') ||
    pinned !== (memo?.pinned ?? false) ||
    background !== (memo?.background ?? '#FFFFFF') ||
    textColor !== (memo?.textColor ?? '#000000') ||
    checklist !== (memo?.checklist ?? false) ||
    JSON.stringify(items) !== JSON.stringify(memo?.items ?? []) ||
    images.join() !== (memo?.images ?? []).join() ||
    format.bold !== (memo?.bold ?? false) ||
    format.underline !== (memo?.underline ?? false) ||
    format.italic !== (memo?.italic ?? false) ||
    format.fontSize !== (memo?.fontSize ?? 15);

  async function discard() {
    await Promise.allSettled(Object.entries(files).map(([id, mime]) => removeAsset(id, mime)));
    close();
  }

  function focusItem(id: string) {
    requestAnimationFrame(() => itemRefs.current[id]?.focus());
  }

  function toggleChecklistMode() {
    setChecklist((prev) => {
      const next = !prev;
      if (next && items.length === 0) {
        const id = randomUUID();
        setItems([{ id, text: '', done: false }]);
        focusItem(id);
      }
      return next;
    });
  }

  function insertItemAfter(index: number) {
    const id = randomUUID();
    setChecklist(true);
    setItems((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, { id, text: '', done: false });
      return next;
    });
    focusItem(id);
  }

  function handleItemKeyPress(index: number, item: MemoCheckItem, key: string) {
    // Samsung Notes behavior: Backspace deletes text normally; pressing Backspace again when empty removes the row
    if (key !== 'Backspace' || item.text.length > 0) return;
    const previousId = index > 0 ? items[index - 1]?.id : undefined;
    setItems((prev) => {
      const next = prev.filter((it) => it.id !== item.id);
      if (next.length === 0) setChecklist(false);
      return next;
    });
    if (previousId) focusItem(previousId);
  }

  async function submit() {
    if (writing.current) return;
    const finalItems = items
      .map((item) => ({ ...item, text: item.text.trim() }))
      .filter((item) => item.text);
    if (!title.trim() && !body.trim() && !finalItems.length && !images.length) {
      setError('제목, 내용 또는 항목을 입력해 주세요.');
      return;
    }
    writing.current = true;
    setBusy(true);
    setError('');
    try {
      const nextMemo: MemoNote = {
        id: memo?.id || randomUUID(),
        title: title.trim(),
        body: body.trim(),
        owner: memo?.owner ?? 2,
        category,
        pinned,
        collapsed: memo?.collapsed ?? false,
        size: memo?.size ?? 'md',
        height: memo?.height,
        order: memo?.order ?? 0,
        homeOrder: memo?.homeOrder ?? 0,
        background,
        textColor,
        checklist: checklist || finalItems.length > 0,
        items: finalItems,
        images,
        ...format,
      };
      const keptFiles = Object.fromEntries(Object.entries(files).filter(([id]) => images.includes(id)));
      await save(nextMemo, keptFiles);
      await Promise.allSettled(
        Object.entries(files).filter(([id]) => !images.includes(id)).map(([id, mime]) => removeAsset(id, mime)),
      );
      close();
    } catch {
      setError('메모를 저장할 수 없어요.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  async function removeCurrent() {
    if (!memo?.id || !erase || writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      await erase(memo.id);
      await discard();
    } catch {
      setError('메모를 삭제할 수 없어요.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={memo ? '메모 편집' : '빠른 메모'}
      fullHeight
      plainHeader
      close={() => void discard()}
      locked={busy}
      dirty={dirty}
      unsavedMessage="지금 닫으면 작성 중인 메모가 사라져요"
      headerRight={
        <IconButton
          label="메모 저장"
          icon={Check}
          disabled={busy}
          color={colors.primary}
          onPress={() => void submit()}
        />
      }
      contentStyle={[styles.canvas, { backgroundColor: background }]}
      footer={
        <View style={styles.footer}>
          {!!error && <Notice text={error} error />}
          <Button title="메모 저장" icon={Check} disabled={busy} onPress={() => void submit()} />
        </View>
      }
    >
      {openMenu !== null && (
        <Pressable
          accessible={false}
          onPress={() => setOpenMenu(null)}
          style={styles.menuDismissBackdrop}
        />
      )}
      <View style={styles.toolbarWrap}>
        <View style={styles.toolbar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="굵게"
            accessibilityState={{ selected: format.bold }}
            aria-pressed={format.bold}
            onPress={() => setFormat((prev) => ({ ...prev, bold: !prev.bold }))}
            style={[styles.toolBtn, format.bold && styles.toolBtnActive]}
          >
            <Type size={17} color={format.bold ? colors.primary : colors.ink} strokeWidth={format.bold ? 2.4 : 1.8} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="밑줄"
            accessibilityState={{ selected: format.underline }}
            aria-pressed={format.underline}
            onPress={() => setFormat((prev) => ({ ...prev, underline: !prev.underline }))}
            style={[styles.toolBtn, format.underline && styles.toolBtnActive]}
          >
            <Underline size={17} color={format.underline ? colors.primary : colors.ink} strokeWidth={1.8} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="기울임"
            accessibilityState={{ selected: format.italic }}
            aria-pressed={format.italic}
            onPress={() => setFormat((prev) => ({ ...prev, italic: !prev.italic }))}
            style={[styles.toolBtn, format.italic && styles.toolBtnActive]}
          >
            <Italic size={17} color={format.italic ? colors.primary : colors.ink} strokeWidth={1.8} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`글자 크기 ${format.fontSize}`}
            accessibilityState={{ expanded: openMenu === 'fontSize' }}
            onPress={() => setOpenMenu((prev) => (prev === 'fontSize' ? null : 'fontSize'))}
            style={[styles.toolBtn, openMenu === 'fontSize' && styles.toolBtnActive]}
          >
            <Text style={styles.fontSizeLabel}>{format.fontSize}▾</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="체크리스트 형식"
            accessibilityState={{ selected: checklist }}
            aria-pressed={checklist}
            onPress={toggleChecklistMode}
            style={[styles.toolBtn, checklist && styles.toolBtnActive]}
          >
            <SquareCheck size={17} color={checklist ? colors.primary : colors.ink} strokeWidth={1.8} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="위젯 배경 색상"
            accessibilityState={{ expanded: openMenu === 'background' }}
            onPress={() => setOpenMenu((prev) => (prev === 'background' ? null : 'background'))}
            style={[styles.toolBtn, openMenu === 'background' && styles.toolBtnActive]}
          >
            <View style={styles.bgColorIcon}>
              <ImageIcon size={19} color={openMenu === 'background' ? colors.primary : colors.ink} strokeWidth={1.8} />
              {background !== '#FFFFFF' && (
                <View style={[styles.bgColorDot, { backgroundColor: background }]} />
              )}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="글씨 색상"
            accessibilityState={{ expanded: openMenu === 'text' }}
            onPress={() => setOpenMenu((prev) => (prev === 'text' ? null : 'text'))}
            style={[styles.toolBtn, openMenu === 'text' && styles.toolBtnActive]}
          >
            <View style={styles.textColorIcon}>
              <Text style={[styles.textColorGlyph, { color: textColor }]}>T</Text>
              <View style={[styles.textColorBar, { backgroundColor: textColor }]} />
            </View>
          </Pressable>
        </View>
        {openMenu === 'fontSize' && (
          <View style={styles.fontDropdownAnchor}>
            <View style={styles.fontDropdown}>
              {memoFontSizes.map((sz) => {
                const selected = format.fontSize === sz;
                return (
                  <Pressable
                    key={sz}
                    accessibilityRole="radio"
                    accessibilityLabel={`글자 크기 ${sz} 선택`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      setFormat((prev) => ({ ...prev, fontSize: sz }));
                      setOpenMenu(null);
                    }}
                    style={({ pressed }) => [styles.fontOptionRow, pressed && ui.pressed]}
                  >
                    <Text style={[styles.fontOptionText, selected && styles.fontOptionTextActive]}>{sz}</Text>
                    {selected && <Check size={14} color={colors.active} strokeWidth={2.2} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        {(openMenu === 'background' || openMenu === 'text') && (
          <View style={styles.paletteAnchor}>
            <View
              pointerEvents="none"
              style={[
                styles.palettePointer,
                openMenu === 'background' ? styles.palettePointerBg : styles.palettePointerText,
              ]}
            />
            <View style={styles.paletteBubble}>
              {(openMenu === 'background' ? memoBackgrounds : memoTextColors).map((swatch) => {
                const isBg = openMenu === 'background';
                const selected = isBg ? swatch.value === background : swatch.value === textColor;
                return (
                  <Pressable
                    key={swatch.value}
                    accessibilityRole="radio"
                    accessibilityLabel={isBg ? `위젯 배경 ${swatch.label}` : `글씨 색상 ${swatch.label}`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      if (isBg) setBackground(swatch.value as MemoBackground);
                      else setTextColor(swatch.value as MemoTextColor);
                      setOpenMenu(null);
                    }}
                    style={[styles.swatch, { backgroundColor: swatch.value }]}
                  >
                    {selected && (
                      <Check size={14} color={isBg ? '#2B2B2B' : colors.white} strokeWidth={2.4} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>

      <View style={styles.titleRow}>
        <TextInput
          accessibilityLabel="제목"
          placeholder="제목을 입력하세요."
          placeholderTextColor={colors.muted}
          value={title}
          maxLength={80}
          returnKeyType="next"
          blurOnSubmit={false}
          onFocus={() => setOpenMenu(null)}
          onSubmitEditing={() => {
            if (checklist && items.length > 0) focusItem(items[0].id);
            else bodyInputRef.current?.focus();
          }}
          onChangeText={(val) => { setTitle(val); setError(''); }}
          style={[styles.titleInput, { color: textColor }]}
        />
        {!!title && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="제목 지우기"
            onPress={() => setTitle('')}
            style={({ pressed }) => [styles.titleClearTarget, pressed && ui.dim]}
          >
            <View style={styles.titleClearCircle}>
              <X size={11} color={colors.muted} strokeWidth={2.2} />
            </View>
          </Pressable>
        )}
      </View>

      {(checklist || items.length > 0) && (
        <View style={styles.checklistSection}>
          {items.map((item, index) => (
            <View key={item.id} style={styles.checkEditRow}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={item.text || '체크 항목'}
                accessibilityState={{ checked: item.done }}
                onPress={() => setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, done: !it.done } : it))}
                style={styles.checkTarget}
              >
                <View style={[styles.checkCircle, item.done && styles.checkCircleDone]}>
                  {item.done && <Check size={11} color={colors.completed} strokeWidth={2.4} />}
                </View>
              </Pressable>
              <TextInput
                ref={(node) => { itemRefs.current[item.id] = node; }}
                accessibilityLabel={`체크 항목 ${index + 1}`}
                placeholder={index === 0 ? '할 일을 입력하세요' : ''}
                placeholderTextColor={colors.muted}
                value={item.text}
                maxLength={80}
                blurOnSubmit={false}
                returnKeyType="next"
                onFocus={() => setOpenMenu(null)}
                onChangeText={(text) => setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, text } : it))}
                onSubmitEditing={() => insertItemAfter(index)}
                onKeyPress={({ nativeEvent }) => handleItemKeyPress(index, item, nativeEvent.key)}
                style={[styles.checkInput, item.done && styles.checkInputDone]}
              />
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="체크 항목 추가"
            onPress={() => insertItemAfter(items.length - 1)}
            style={({ pressed }) => [styles.addCheckLine, pressed && ui.pressed]}
          >
            <Plus size={14} color={colors.muted} strokeWidth={1.8} />
            <Text style={styles.addCheckLineText}>항목 추가</Text>
          </Pressable>
        </View>
      )}

      {!!images.length && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageStrip}>
          {images.map((id, index) => (
            <View key={id} style={styles.imageCard}>
              <PhotoMedia id={id} mime={files[id] ?? media[id]} />
              <View style={styles.imageRemove}>
                <IconButton
                  label={`${index + 1}번 이미지 제거`}
                  icon={X}
                  disabled={busy}
                  onPress={() => setImages((prev) => prev.filter((item) => item !== id))}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <TextInput
        ref={bodyInputRef}
        accessibilityLabel="내용"
        multiline
        value={body}
        onFocus={() => setOpenMenu(null)}
        onChangeText={(val) => { setBody(val); setError(''); }}
        placeholder="메모 내용을 입력하세요."
        placeholderTextColor={colors.muted}
        style={[
          styles.bodyInput,
          {
            color: textColor,
            fontFamily: format.bold ? fonts.strong : fonts.body,
            fontSize: format.fontSize,
            lineHeight: Math.round(format.fontSize * 1.5),
            fontStyle: format.italic ? 'italic' : 'normal',
            textDecorationLine: format.underline ? 'underline' : 'none',
          },
        ]}
        textAlignVertical="top"
      />

      <View style={styles.metaSection}>
        <View style={styles.categories}>
          <Text style={styles.metaLabel}>카테고리</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !category }}
            onPress={() => setCategory(undefined)}
            style={[styles.catChip, !category && styles.catChipActive]}
          >
            <Text style={[styles.catChipText, !category && styles.catChipTextActive]}>없음</Text>
          </Pressable>
          {categories.map((name) => {
            const selected = category === name;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setCategory(name)}
                style={[styles.catChip, selected && styles.catChipActive]}
              >
                <Text style={[styles.catChipText, selected && styles.catChipTextActive]}>{name}</Text>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="새 카테고리 추가"
            onPress={() => setAddingCat((prev) => !prev)}
            style={styles.catAddChip}
          >
            <Plus size={13} color={colors.primary} strokeWidth={2.2} />
          </Pressable>
        </View>
        {addingCat && (
          <View style={styles.catAddRow}>
            <TextInput
              accessibilityLabel="메모 새 카테고리 이름"
              placeholder="새 카테고리 입력"
              placeholderTextColor={colors.muted}
              value={newCatName}
              maxLength={20}
              onChangeText={setNewCatName}
              onSubmitEditing={() => {
                const clean = newCatName.trim().slice(0, 20);
                if (clean && clean !== '전체') {
                  onAddCategory(clean);
                  setCategory(clean);
                }
                setNewCatName('');
                setAddingCat(false);
              }}
              returnKeyType="done"
              style={styles.catAddInput}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const clean = newCatName.trim().slice(0, 20);
                if (clean && clean !== '전체') {
                  onAddCategory(clean);
                  setCategory(clean);
                }
                setNewCatName('');
                setAddingCat(false);
              }}
              style={styles.catAddConfirm}
            >
              <Text style={styles.catAddConfirmText}>추가</Text>
            </Pressable>
          </View>
        )}
        <SwitchRow label="홈탭 즐겨찾기" enabled={pinned} onChange={setPinned} />

        {!!memo?.id && !!erase && (
          confirmDelete ? (
            <View style={styles.deleteBox}>
              <Text style={ui.label}>이 메모를 삭제할까요?</Text>
              <View style={styles.deleteActions}>
                <Button title="취소" variant="outline" onPress={() => setConfirmDelete(false)} />
                <Button title="삭제" variant="danger" disabled={busy} onPress={() => void removeCurrent()} />
              </View>
            </View>
          ) : (
            <Button title="메모 삭제" icon={Trash2} variant="danger" onPress={() => setConfirmDelete(true)} />
          )
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flexGrow: 1,
    gap: 12,
    position: 'relative',
  },
  menuDismissBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  toolbarWrap: {
    alignItems: 'center',
    zIndex: 20,
    elevation: 10,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    maxWidth: 316,
    height: 36,
    borderRadius: 21,
    backgroundColor: '#FFF5F9',
    paddingHorizontal: 10,
  },
  toolBtn: {
    minWidth: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 17,
    paddingHorizontal: 4,
  },
  toolBtnActive: {
    backgroundColor: colors.pressed,
  },
  fontSizeLabel: {
    fontFamily: fonts.strong,
    fontSize: 14,
    color: colors.ink,
  },
  bgColorIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgColorDot: {
    position: 'absolute',
    right: -3,
    bottom: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#4A4A4A',
  },
  textColorIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  textColorGlyph: {
    fontFamily: fonts.strong,
    fontSize: 15,
    lineHeight: 16,
  },
  textColorBar: {
    width: 15,
    height: 2.5,
    borderRadius: 1.5,
  },
  fontDropdownAnchor: {
    width: '100%',
    maxWidth: 316,
    alignItems: 'center',
    marginTop: 6,
  },
  fontDropdown: {
    width: 72,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#DADADA',
    paddingVertical: 4,
    boxShadow: '0px 2px 8px rgba(80, 54, 64, 0.1)',
  },
  fontOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    height: 26,
    borderRadius: 6,
  },
  fontOptionText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
  },
  fontOptionTextActive: {
    fontFamily: fonts.strong,
    color: colors.active,
  },
  paletteAnchor: {
    width: '100%',
    maxWidth: 316,
    alignItems: 'flex-end',
    marginTop: 7,
  },
  palettePointer: {
    position: 'absolute',
    top: -6,
    width: 12,
    height: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: '#DADADA',
    transform: [{ rotate: '45deg' }],
    zIndex: 2,
  },
  palettePointerBg: {
    right: 60,
  },
  palettePointerText: {
    right: 18,
  },
  paletteBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 208,
    height: 44,
    gap: 8,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#DADADA',
    boxShadow: '0px 2px 8px rgba(80, 54, 64, 0.1)',
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4A4A4A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DADADA',
    backgroundColor: colors.white,
    paddingLeft: 16,
    paddingRight: 6,
  },
  titleInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.strong,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.25,
    color: colors.ink,
    paddingVertical: 8,
  },
  titleClearTarget: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleClearCircle: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D6CDD1',
    backgroundColor: '#F5F1F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistSection: {
    gap: 2,
  },
  checkEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkTarget: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.3,
    borderColor: '#B5ABB0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    borderColor: colors.completed,
    backgroundColor: '#FFF5F6',
  },
  checkInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    paddingVertical: 5,
  },
  checkInputDone: {
    color: '#A59DA1',
    textDecorationLine: 'line-through',
  },
  addCheckLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 7,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  addCheckLineText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.muted,
  },
  imageStrip: {
    gap: 10,
    paddingVertical: 4,
  },
  imageCard: {
    width: 112,
    height: 112,
    borderRadius: 12,
    overflow: 'hidden',
  },
  imageRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    borderRadius: 20,
    backgroundColor: '#FFFFFFDD',
  },
  bodyInput: {
    minHeight: 150,
    color: colors.ink,
    letterSpacing: -0.15,
    paddingVertical: 6,
  },
  metaSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: 12,
    gap: 10,
  },
  metaLabel: {
    ...ui.label,
    marginRight: 6,
  },
  categories: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  catChip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catChipActive: {
    borderColor: colors.primary,
    backgroundColor: '#FFF3F8',
  },
  catChipText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    color: '#B38C9D',
  },
  catChipTextActive: {
    color: colors.primary,
  },
  catAddChip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5B8CA',
    backgroundColor: '#FFF3F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catAddInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink,
  },
  catAddConfirm: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  catAddConfirmText: {
    fontFamily: fonts.strong,
    fontSize: 12,
    color: colors.white,
  },
  deleteBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFF5F6',
    gap: 8,
  },
  deleteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  footer: {
    gap: 6,
  },
});
