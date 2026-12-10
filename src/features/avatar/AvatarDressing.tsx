import { Check, Download, RotateCcw, Undo2, X } from 'lucide-react-native';
import { createContext, useContext, useRef, useState, type KeyboardEvent } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type Svg from 'react-native-svg';
import type { AvatarKit, AvatarLook, StudioAvatarLook } from '../../shared/domain/model';
import { saveAvatarPng } from './avatarPng';
import {
  StudioAvatar, resolveStudioLook, studioDefault, studioHeight, studioKit, studioParts, studioSections, studioWidth, type StudioSection,
} from './avatarStudio';
import { Button, colors, fonts, Notice, Sheet, touchTarget, ui, useLayout } from '../../shared/ui/ui';

export const AvatarLooks = createContext<Record<string, AvatarLook> | undefined>(undefined);

type Draft = { look: StudioAvatarLook; past: StudioAvatarLook[]; listRevision: number };
type OpeningOption = { key: string; id: string | null; listHeight?: number; contentHeight?: number; frame?: { y: number; height: number }; positioned?: boolean };
const optionPadding = 7;

function initialDraft(saved: AvatarLook | undefined, avatar: number): Draft {
  return { look: saved ? resolveStudioLook(saved, avatar) : studioDefault(avatar), past: [], listRevision: 0 };
}

function sameLook(left: StudioAvatarLook, right: StudioAvatarLook) {
  return studioKit(left) === studioKit(right) && studioSections.every(([key]) => left.studio[key] === right.studio[key]);
}

const avatarBackgrounds = [
  ['기본 배경', 'transparent'],
  ['분홍 배경', '#FFF0F6'],
  ['보라 배경', '#EFEBFF'],
  ['크림 배경', '#FFF7DB'],
  ['초록 배경', '#E6F6E8'],
] as const;

export function AvatarDressing({
  userId,
  name,
  avatar,
  close,
  save,
  companion,
  background,
}: {
  userId: string;
  name: string;
  avatar: number;
  close: () => void;
  save: (userId: string, look?: AvatarLook, background?: string) => Promise<void>;
  companion?: StudioAvatarLook;
  background?: string;
}) {
  const saved = useContext(AvatarLooks)?.[userId];
  const { columns, height, width } = useLayout();
  const { fontScale } = useWindowDimensions();
  const largeChoices = fontScale >= 1.4;
  const [draft, setDraft] = useState(() => initialDraft(saved, avatar));
  const [group, setGroup] = useState<StudioSection>('bang');
  const [mode, setMode] = useState<'avatar' | 'background'>('avatar');
  const [draftBackground, setDraftBackground] = useState(background ?? 'transparent');
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const preview = useRef<Svg>(null);
  const optionList = useRef<ScrollView>(null);
  const openingOption = useRef<OpeningOption>(undefined);

  const actionsDisabled = busy || exporting;
  const shortPortrait = !columns && height < 540;
  const limitedHeight = !columns && height < 660;
  const referenceScale = Math.min(1.06, width / 412);
  const figureWidth = companion && !shortPortrait
    ? Math.max(64, Math.min(147 * referenceScale, (columns ? width * 0.39 : width - 40) * 0.44, height * (limitedHeight ? 0.18 : 0.30)))
    : columns
      ? Math.max(64, Math.min(220, ((height - 195) * studioWidth) / studioHeight))
      : shortPortrait ? 76 : Math.max(76, Math.min(176, height * 0.215));
  const kit = studioKit(draft.look);
  const listKey = `${kit}:${group}:${draft.listRevision}`;
  if (openingOption.current?.key !== listKey) openingOption.current = { key: listKey, id: draft.look.studio[group] };
  const initialOption = openingOption.current;
  const options = studioParts(draft.look)[group];
  const wrapCategories = !columns && !limitedHeight && width - 40 < touchTarget * studioSections.length;
  const baseline = initialDraft(saved, avatar).look;
  const lookDirty = !sameLook(draft.look, baseline) || draftBackground !== (background ?? 'transparent');
  const choices = group === 'brow' ? [{ id: null, label: '선택 안 함', thumb: undefined }, ...options] : options;

  function showOpeningOption(option: OpeningOption | undefined) {
    if (!option || option.positioned || !option.listHeight || !option.contentHeight || !option.frame) return;
    option.positioned = true;
    requestAnimationFrame(() => {
      if (openingOption.current !== option || !option.listHeight || !option.frame) return;
      const { y, height: frameHeight } = option.frame;
      if (y + frameHeight + optionPadding * 2 > option.listHeight) {
        optionList.current?.scrollTo({ y, animated: false });
      }
    });
  }

  function selectKit(next: AvatarKit) {
    if (next === kit) return;
    edit((_current, past) =>
      [...past].reverse().find((look) => studioKit(look) === next) ??
      (studioKit(baseline) === next ? baseline : studioDefault(avatar, next)),
    );
  }

  function selectPart(part: string | null) {
    edit((look) => ({ ...look, studio: { ...look.studio, [group]: part } }));
  }

  function moveChoice(event: KeyboardEvent<HTMLElement>, index: number) {
    if (actionsDisabled) return;
    const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!direction) return;
    const next = (index + direction + choices.length) % choices.length;
    const radio = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[next];
    if (!radio) return;
    event.preventDefault();
    selectPart(choices[next].id);
    radio.focus();
  }

  function edit(change: (current: StudioAvatarLook, past: StudioAvatarLook[]) => StudioAvatarLook, revealSelection = false) {
    setMessage(undefined);
    setDraft(({ look, past, listRevision }) => {
      const next = change(look, past);
      const revision = listRevision + Number(revealSelection);
      return sameLook(next, look)
        ? { look, past, listRevision: revision }
        : { look: next, past: [...past.slice(-29), look], listRevision: revision };
    });
  }

  function undo() {
    setMessage(undefined);
    setDraft((current) => {
      const previous = current.past.at(-1);
      if (!previous) return current;
      return {
        look: previous,
        past: current.past.slice(0, -1),
        listRevision: current.listRevision + Number(previous.studio[group] !== current.look.studio[group]),
      };
    });
  }

  async function submit(next?: AvatarLook) {
    setBusy(true);
    setMessage(undefined);
    try {
      await save(userId, next, draftBackground);
      close();
    } catch {
      setMessage({ text: '코디를 저장할 수 없어요. 다시 시도해 주세요.', error: true });
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!preview.current) return;
    setExporting(true);
    setMessage(undefined);
    try {
      if (await saveAvatarPng(preview.current)) setMessage({ text: '캐릭터 PNG를 저장했어요.', error: false });
    } catch {
      setMessage({ text: 'PNG를 저장할 수 없어요. 다시 시도해 주세요.', error: true });
    } finally {
      setExporting(false);
    }
  }

  const categoryTabs = studioSections.map(([key, label]) => (
    <Pressable
      key={key}
      accessibilityRole="tab"
      accessibilityState={{ selected: group === key }}
      aria-selected={group === key}
      onPress={() => setGroup(key)}
      style={[styles.section, wrapCategories && styles.wrappedSection, group === key && styles.activeSection]}
    >
      <Text numberOfLines={1} style={[styles.sectionLabel, group === key && styles.activeSectionLabel]}>
        {label}
      </Text>
    </Pressable>
  ));

  const kitPicker = (
    <View style={styles.kitOptions}>
      {([['male', '남자'], ['female', '여자']] as const).map(([value, label]) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityLabel={`${label} 캐릭터`}
          accessibilityState={{ selected: kit === value }}
          aria-pressed={kit === value}
          disabled={actionsDisabled}
          style={styles.kitTarget}
          onPress={() => selectKit(value)}
        >
          {({ pressed }) => (
            <View style={[styles.kitLabel, kit === value && styles.kitSelected, pressed && ui.pressed]}>
              <Text style={[ui.label, kit === value && styles.kitSelectedText]}>{label}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );

  return (
    <Sheet
      title="꾸미기"
      close={close}
      fullHeight
      plainHeader
      scroll={false}
      locked={actionsDisabled}
      dirty={lookDirty}
      unsavedMessage="지금 나가면 변경한 아바타와 배경이 저장되지 않아요"
      footer={
        <>
          {message && <Notice text={message.text} error={message.error} />}
          <View style={styles.actions}>
            <Button title="" label="되돌리기" icon={Undo2} variant="quiet" disabled={actionsDisabled || draft.past.length === 0} onPress={undo} />
            <Button title="" label="초기화" icon={RotateCcw} variant="quiet" disabled={actionsDisabled} onPress={() => edit(() => studioDefault(avatar, kit), true)} />
            <Button title="" label="PNG 저장" icon={Download} variant="quiet" disabled={actionsDisabled} onPress={() => void download()} />
            <View style={styles.referenceSave}>
              <Button title="저장" label="코디 저장하기" icon={Check} disabled={actionsDisabled} onPress={() => void submit(draft.look)} />
            </View>
          </View>
        </>
      }
    >
      <View style={[styles.wardrobe, columns && styles.columns]}>
        <View style={[styles.preview, columns && styles.previewColumn, shortPortrait && styles.previewCompact]}>
          <View style={styles.previewTabs} accessibilityRole="tablist">
            {([['avatar', '아바타'], ['background', '배경']] as const).map(([key, label]) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === key }}
                aria-selected={mode === key}
                onPress={() => setMode(key)}
                style={[styles.previewTab, mode === key && styles.previewTabSelected]}
              >
                <Text style={[ui.label, mode === key && styles.activeSectionLabel]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={[styles.figures, !columns && styles.referenceFigures, { backgroundColor: draftBackground }]}>
            <View style={{ width: figureWidth, aspectRatio: studioWidth / studioHeight }} testID="mannequin">
              <StudioAvatar look={draft.look} svgRef={preview} />
            </View>
            {companion && !shortPortrait && (
              <View style={[styles.companion, { width: figureWidth, aspectRatio: studioWidth / studioHeight }]}>
                <StudioAvatar look={companion} />
              </View>
            )}
          </View>
          {!shortPortrait && mode === 'avatar' && <View style={styles.referencePicker}>{kitPicker}</View>}
          {shortPortrait && (
            <View style={styles.previewBarCompact}>
              <Text numberOfLines={1} ellipsizeMode="tail" style={ui.label}>{name}</Text>
              {kitPicker}
            </View>
          )}
        </View>

        {mode === 'background' ? (
          <View style={styles.backgroundOptions}>
            {avatarBackgrounds.map(([label, value]) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: draftBackground === value }}
                aria-checked={draftBackground === value}
                onPress={() => setDraftBackground(value)}
                style={styles.backgroundTarget}
              >
                <View style={[styles.backgroundSwatch, { backgroundColor: value }, draftBackground === value && styles.selected]}>
                  {draftBackground === value && <Check size={17} color={colors.primary} />}
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.options}>
            {wrapCategories ? (
              <View accessibilityRole="tablist" style={[styles.sections, styles.sectionsWrap]}>
                {categoryTabs}
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={limitedHeight}
                persistentScrollbar={limitedHeight}
                style={styles.sectionScroll}
                contentContainerStyle={styles.sectionScrollContent}
              >
                <View accessibilityRole="tablist" style={styles.sections}>
                  {categoryTabs}
                </View>
              </ScrollView>
            )}
            <ScrollView
              key={listKey}
              ref={optionList}
              persistentScrollbar
              style={styles.optionList}
              contentContainerStyle={styles.optionContent}
              testID="wardrobe-choices"
              onLayout={({ nativeEvent }) => {
                if (!initialOption) return;
                initialOption.listHeight = nativeEvent.layout.height;
                showOpeningOption(initialOption);
              }}
              onContentSizeChange={(_, contentHeight) => {
                if (!initialOption) return;
                initialOption.contentHeight = contentHeight;
                showOpeningOption(initialOption);
              }}
            >
              <View accessibilityRole="radiogroup" style={[styles.tiles, !columns && !largeChoices && styles.referenceTiles]}>
                {choices.map((option, index) => {
                  const active = draft.look.studio[group] === option.id;
                  return (
                    <Pressable
                      key={option.id ?? 'none'}
                      accessibilityRole="radio"
                      accessibilityLabel={option.label}
                      disabled={actionsDisabled}
                      accessibilityState={{ checked: active }}
                      aria-checked={active}
                      onPress={() => selectPart(option.id)}
                      onLayout={
                        initialOption && initialOption.id === option.id
                          ? ({ nativeEvent }) => {
                              initialOption.frame = nativeEvent.layout;
                              showOpeningOption(initialOption);
                            }
                          : undefined
                      }
                      {...(Platform.OS === 'web' && {
                        tabIndex: active ? 0 : -1,
                        onKeyDown: (event: KeyboardEvent<HTMLElement>) => moveChoice(event, index),
                      })}
                      style={({ pressed }) => [
                        styles.choice,
                        !columns && !largeChoices && { width: (width - 40 - 36) / 4, minHeight: Math.round(69 * referenceScale) },
                        largeChoices && styles.choiceLarge,
                        active && styles.selected,
                        pressed && ui.pressed,
                      ]}
                    >
                      {option.thumb ? (
                        <Image accessible={false} source={{ uri: option.thumb }} resizeMode="contain" style={styles.thumb} />
                      ) : (
                        <X size={20} color={colors.muted} />
                      )}
                      <Text numberOfLines={largeChoices ? undefined : 1} ellipsizeMode="tail" style={styles.choiceLabel}>
                        {option.label}
                      </Text>
                      {active && (
                        <View testID="avatar-choice-selected" style={styles.check}>
                          <Check color={colors.white} size={12} />
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wardrobe: { flex: 1, minHeight: 0, paddingHorizontal: 20, paddingTop: 4, gap: 8 },
  previewTabs: { flexDirection: 'row', backgroundColor: colors.pressed, borderRadius: 24, padding: 3, marginVertical: 4, alignSelf: 'stretch' },
  previewTab: { flex: 1, minHeight: 40, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
  previewTabSelected: { backgroundColor: colors.white },
  backgroundOptions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingVertical: 18 },
  backgroundTarget: { width: touchTarget, height: touchTarget, justifyContent: 'center', alignItems: 'center' },
  backgroundSwatch: {
    width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.line,
    justifyContent: 'center', alignItems: 'center',
  },
  columns: { flexDirection: 'row' },
  preview: { backgroundColor: colors.white, padding: 4, justifyContent: 'center', alignItems: 'center' },
  previewColumn: { width: '39%', marginBottom: 6 },
  previewCompact: { flexDirection: 'row', paddingHorizontal: 8 },
  previewBarCompact: { flex: 1, justifyContent: 'center', gap: 4 },
  figures: { flexDirection: 'row', gap: 8, alignItems: 'center', borderRadius: 16, padding: 6 },
  referenceFigures: { gap: 20, justifyContent: 'center' },
  referencePicker: { alignItems: 'center', marginTop: 4, marginBottom: 6 },
  companion: { opacity: 0.45 },
  kitOptions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kitTarget: { minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center', alignItems: 'center' },
  kitLabel: { minWidth: 48, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, alignItems: 'center' },
  kitSelected: { backgroundColor: colors.header },
  kitSelectedText: { color: colors.primary },
  options: { flex: 1, minWidth: 0, minHeight: 0 },
  optionList: { flex: 1 },
  optionContent: { paddingVertical: optionPadding, gap: 8 },
  sectionScroll: { flexGrow: 0, flexShrink: 0 },
  sectionScrollContent: { flexGrow: 1 },
  sections: { flexGrow: 1, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  section: {
    flexGrow: 1, minWidth: touchTarget, minHeight: touchTarget, paddingHorizontal: 6,
    justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  sectionsWrap: { flexGrow: 0, flexShrink: 0, minHeight: touchTarget * 2, flexWrap: 'wrap' },
  wrappedSection: { flexBasis: '25%' },
  activeSection: { borderBottomColor: colors.primary },
  sectionLabel: { color: colors.muted, fontFamily: fonts.body, fontSize: 13 },
  activeSectionLabel: { color: colors.primary, fontFamily: fonts.strong },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  referenceTiles: { gap: 12 },
  choice: {
    width: '23%', maxWidth: 108, minHeight: 61, padding: 4, borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.white,
    justifyContent: 'space-between', alignItems: 'center',
  },
  choiceLarge: { width: '30%', maxWidth: 168 },
  selected: { borderColor: colors.primary, backgroundColor: colors.header },
  thumb: { width: '86%', height: 34 },
  choiceLabel: { color: colors.ink, fontFamily: fonts.body, fontSize: 11, maxWidth: '100%', textAlign: 'center' },
  check: { position: 'absolute', right: 2, top: 2, backgroundColor: colors.primary, padding: 2, borderRadius: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  referenceSave: { minWidth: 108, marginLeft: 'auto' },
});
