import { randomUUID } from 'expo-crypto';
import { launchImageLibraryAsync } from 'expo-image-picker';
import {
  Bold, Check, ImagePlus, Italic, ListChecks, Palette, Plus, Trash2, Underline, X,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { assetMime } from '../../services/media/media-types';
import { removeAsset, storeAsset } from '../../services/media/media';
import { Button, colors, fonts, IconButton, Notice, Sheet, SwitchRow, touchTarget, ui } from '../../shared/ui/ui';
import {
  memoBackgrounds, type MemoBackground, type MemoCheckItem, type MemoNote, type MemoOwner, type PersonIndex,
} from './coupleJournal';
import { PhotoMedia } from './CouplePhotos';

export function QuickMemoEditor({
  memo,
  active,
  defaultOwner = 2,
  media,
  close,
  save,
  erase,
}: {
  memo?: MemoNote;
  active: PersonIndex;
  defaultOwner?: MemoOwner;
  media: Record<string, string>;
  close: () => void;
  save: (memo: MemoNote, files: Record<string, string>) => Promise<void>;
  erase?: (id: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(memo?.title ?? '');
  const [body, setBody] = useState(memo?.body ?? '');
  const [owner, setOwner] = useState<MemoOwner>(memo?.owner ?? defaultOwner);
  const [pinned, setPinned] = useState(memo?.pinned ?? false);
  const [background, setBackground] = useState<MemoBackground>(memo?.background ?? '#FFFFFF');
  const [showPalette, setShowPalette] = useState(false);
  const [checklist, setChecklist] = useState(memo?.checklist ?? false);
  const [items, setItems] = useState<MemoCheckItem[]>(memo?.items ?? []);
  const [newItemText, setNewItemText] = useState('');
  const [images, setImages] = useState<string[]>(memo?.images ?? []);
  const [files, setFiles] = useState<Record<string, string>>({});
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

  const dirty =
    title !== (memo?.title ?? '') ||
    body !== (memo?.body ?? '') ||
    owner !== (memo?.owner ?? defaultOwner) ||
    pinned !== (memo?.pinned ?? false) ||
    background !== (memo?.background ?? '#FFFFFF') ||
    checklist !== (memo?.checklist ?? false) ||
    JSON.stringify(items) !== JSON.stringify(memo?.items ?? []) ||
    images.join() !== (memo?.images ?? []).join() ||
    format.bold !== (memo?.bold ?? false) ||
    format.underline !== (memo?.underline ?? false) ||
    format.italic !== (memo?.italic ?? false) ||
    format.fontSize !== (memo?.fontSize ?? 15) ||
    !!newItemText.trim();

  async function discard() {
    await Promise.allSettled(Object.entries(files).map(([id, mime]) => removeAsset(id, mime)));
    close();
  }

  function addCheckItem() {
    const clean = newItemText.trim();
    if (!clean) return;
    setChecklist(true);
    setItems((prev) => [...prev, { id: randomUUID(), text: clean, done: false }]);
    setNewItemText('');
  }

  async function attachImage() {
    if (writing.current || images.length >= 6) return;
    writing.current = true;
    setBusy(true);
    setError('');
    const stored: Record<string, string> = {};
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 6 - images.length,
        quality: 0.85,
      });
      if (result.canceled) return;
      for (const asset of result.assets.slice(0, 6 - images.length)) {
        const mime = assetMime(asset);
        const id = randomUUID();
        await storeAsset(asset, id, mime);
        stored[id] = mime;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '이미지를 첨부할 수 없어요.');
    } finally {
      setFiles((prev) => ({ ...prev, ...stored }));
      setImages((prev) => [...prev, ...Object.keys(stored)]);
      writing.current = false;
      setBusy(false);
    }
  }

  async function submit() {
    if (writing.current) return;
    const finalItems = [
      ...items.map((item) => ({ ...item, text: item.text.trim() })).filter((item) => item.text),
      ...(newItemText.trim() ? [{ id: randomUUID(), text: newItemText.trim(), done: false }] : []),
    ];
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
        owner,
        pinned,
        collapsed: memo?.collapsed ?? false,
        size: memo?.size ?? 'md',
        order: memo?.order ?? 0,
        background,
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
            <Bold size={18} color={format.bold ? colors.primary : colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="밑줄"
            accessibilityState={{ selected: format.underline }}
            aria-pressed={format.underline}
            onPress={() => setFormat((prev) => ({ ...prev, underline: !prev.underline }))}
            style={[styles.toolBtn, format.underline && styles.toolBtnActive]}
          >
            <Underline size={18} color={format.underline ? colors.primary : colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="기울임"
            accessibilityState={{ selected: format.italic }}
            aria-pressed={format.italic}
            onPress={() => setFormat((prev) => ({ ...prev, italic: !prev.italic }))}
            style={[styles.toolBtn, format.italic && styles.toolBtnActive]}
          >
            <Italic size={18} color={format.italic ? colors.primary : colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`글자 크기 ${format.fontSize}`}
            onPress={() => setFormat((prev) => ({ ...prev, fontSize: prev.fontSize >= 21 ? 13 : prev.fontSize + 2 }))}
            style={styles.toolBtn}
          >
            <Text style={styles.fontSizeLabel}>{format.fontSize}▾</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="체크리스트 형식"
            accessibilityState={{ selected: checklist }}
            aria-pressed={checklist}
            onPress={() => setChecklist((prev) => !prev)}
            style={[styles.toolBtn, checklist && styles.toolBtnActive]}
          >
            <ListChecks size={18} color={checklist ? colors.primary : colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="메모 이미지 첨부"
            disabled={busy || images.length >= 6}
            onPress={() => void attachImage()}
            style={[styles.toolBtn, (busy || images.length >= 6) && ui.disabled]}
          >
            <ImagePlus size={18} color={colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="메모 배경색"
            accessibilityState={{ expanded: showPalette }}
            onPress={() => setShowPalette((prev) => !prev)}
            style={[styles.toolBtn, showPalette && styles.toolBtnActive]}
          >
            <Palette size={18} color={showPalette ? colors.primary : colors.ink} />
          </Pressable>
        </View>
        {showPalette && (
          <View style={styles.paletteRow}>
            {memoBackgrounds.map((bg) => {
              const selected = bg.value === background;
              return (
                <Pressable
                  key={bg.value}
                  accessibilityRole="radio"
                  accessibilityLabel={`배경색 ${bg.label}`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => { setBackground(bg.value); setShowPalette(false); }}
                  style={[styles.swatch, { backgroundColor: bg.value }, selected && styles.swatchSelected]}
                >
                  {selected && <Check size={14} color={colors.primary} />}
                </Pressable>
              );
            })}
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
          onChangeText={(val) => { setTitle(val); setError(''); }}
          style={styles.titleInput}
        />
        {!!title && (
          <IconButton label="제목 지우기" icon={X} onPress={() => setTitle('')} />
        )}
      </View>

      {(checklist || items.length > 0) && (
        <View style={styles.checklistSection}>
          {items.map((item) => (
            <View key={item.id} style={styles.checkEditRow}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={item.text || '체크 항목'}
                accessibilityState={{ checked: item.done }}
                onPress={() => setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, done: !it.done } : it))}
                style={styles.checkTarget}
              >
                <View style={[styles.checkCircle, item.done && styles.checkCircleDone]}>
                  {item.done && <Check size={12} color={colors.completed} strokeWidth={2.5} />}
                </View>
              </Pressable>
              <TextInput
                accessibilityLabel="체크 항목 내용"
                value={item.text}
                maxLength={80}
                onChangeText={(text) => setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, text } : it))}
                style={[styles.checkInput, item.done && styles.checkInputDone]}
              />
              <IconButton
                label={`${item.text || '항목'} 삭제`}
                icon={X}
                onPress={() => setItems((prev) => prev.filter((it) => it.id !== item.id))}
              />
            </View>
          ))}
          <View style={styles.addItemRow}>
            <TextInput
              accessibilityLabel="새 체크 항목"
              placeholder="할 일을 입력하고 추가하세요"
              placeholderTextColor={colors.muted}
              value={newItemText}
              maxLength={80}
              onChangeText={setNewItemText}
              onSubmitEditing={addCheckItem}
              returnKeyType="done"
              style={styles.newItemInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="항목 추가"
              onPress={addCheckItem}
              style={({ pressed }) => [styles.addItemBtn, pressed && ui.pressed]}
            >
              <Plus size={16} color={colors.primary} />
              <Text style={styles.addItemBtnText}>추가</Text>
            </Pressable>
          </View>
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
        accessibilityLabel="내용"
        multiline
        value={body}
        onChangeText={(val) => { setBody(val); setError(''); }}
        placeholder="메모 내용을 입력하세요."
        placeholderTextColor={colors.muted}
        style={[
          styles.bodyInput,
          {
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
          {([[active, '나'], [2, '함께']] as const).map(([value, name]) => (
            <Button
              key={value}
              title={name}
              variant={owner === value ? 'primary' : 'outline'}
              onPress={() => setOwner(value)}
            />
          ))}
        </View>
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
  },
  toolbarWrap: {
    alignItems: 'center',
    gap: 8,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: '#FFF5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#F6DDE7',
  },
  toolBtn: {
    minWidth: 40,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 6,
  },
  toolBtnActive: {
    backgroundColor: colors.pressed,
  },
  fontSizeLabel: {
    fontFamily: fonts.strong,
    fontSize: 13,
    color: colors.ink,
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 6,
  },
  titleInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.strong,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.25,
    color: colors.ink,
    paddingVertical: 8,
  },
  checklistSection: {
    gap: 6,
  },
  checkEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkTarget: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1.5,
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
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
    paddingVertical: 6,
  },
  checkInputDone: {
    color: '#A59DA1',
    textDecorationLine: 'line-through',
  },
  addItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  newItemInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFFFFCC',
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink,
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.softPink,
  },
  addItemBtnText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    color: colors.primary,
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
    gap: 8,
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
