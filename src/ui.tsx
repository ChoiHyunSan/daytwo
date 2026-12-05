import type { ComponentType, ReactNode } from 'react';
import { X } from 'lucide-react-native';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch,
  Text, TextInput, View, type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export const colors = {
  paper: '#FBF3E8',
  white: '#FBF6EE',
  ink: '#4D382B',
  muted: '#795F4F',
  forest: '#879953',
  leaf: '#CBD287',
  lavender: '#F2E6D5',
  line: '#E1D0BB',
  danger: '#A33138',
};

export const fonts = { body: 'Pretendard', strong: 'PretendardBold' };

export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });

export function Button({
  title, onPress, icon: Icon, variant = 'primary', disabled = false,
}: { title: string; onPress: () => void; icon?: Icon; variant?: 'primary' | 'outline' | 'danger'; disabled?: boolean }) {
  const ink = variant === 'primary' ? colors.white : variant === 'danger' ? colors.danger : colors.forest;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [ui.button, variant === 'primary' ? ui.primary : ui.outline, (pressed || disabled) && ui.dim]}
    >
      {Icon && <Icon size={18} color={ink} />}
      <Text style={[ui.buttonText, { color: ink }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ label, icon: Icon, onPress, filled = false }: { label: string; icon: Icon; onPress: () => void; filled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} style={({ pressed }) => [ui.iconButton, filled && ui.primary, pressed && ui.dim]}
    >
      <Icon size={21} color={filled ? colors.white : colors.forest} />
    </Pressable>
  );
}

export function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <View style={ui.sectionTitle}>
      <View style={ui.grow}>
        <Text accessibilityRole="header" style={ui.title}>{title}</Text>
        {detail && <Text style={ui.muted}>{detail}</Text>}
      </View>
      {action}
    </View>
  );
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[ui.input, input.multiline && ui.multiline, input.style]}
      />
    </View>
  );
}

export function SwitchRow({ label, detail, enabled, onChange }: { label: string; detail?: string; enabled: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={ui.switchRow}>
      <View style={ui.grow}>
        <Text style={ui.label}>{label}</Text>
        {detail && <Text style={ui.muted}>{detail}</Text>}
      </View>
      <Switch
        accessibilityLabel={label} value={enabled} onValueChange={onChange}
        trackColor={{ false: colors.line, true: colors.forest }}
        thumbColor={Platform.OS === 'android' ? colors.white : undefined}
      />
    </View>
  );
}

export function Notice({ text, error = false }: { text: string; error?: boolean }) {
  return <Text accessibilityLiveRegion="polite" style={[ui.notice, error && ui.error]}>{text}</Text>;
}

export function Empty({ icon: Icon, title, detail, action }: { icon: Icon; title: string; detail: string; action?: ReactNode }) {
  return (
    <View style={ui.empty}>
      <View style={ui.emptyIcon}><Icon size={25} color={colors.forest} strokeWidth={1.5} /></View>
      <Text style={ui.emptyTitle}>{title}</Text>
      <Text style={[ui.muted, ui.center]}>{detail}</Text>
      {action}
    </View>
  );
}

export function Sheet({
  title, close, children, locked = false,
}: { title: string; close: () => void; children: ReactNode; locked?: boolean }) {
  return (
    <Modal animationType="fade" transparent visible onRequestClose={locked ? () => {} : close}>
      <SafeAreaView style={ui.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={ui.sheetFrame}>
          <View style={ui.sheet} accessibilityViewIsModal>
            <View style={ui.sheetHeader}>
              <Text accessibilityRole="header" style={ui.sheetTitle}>{title}</Text>
              {!locked && <IconButton label="닫기" icon={X} onPress={close} />}
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.sheetContent}>
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function Chip({ label }: { label: string }) {
  return <View style={ui.chip}><Text style={ui.chipLabel}>{label}</Text></View>;
}

export function SeparatorLabel({ text }: { text: string }) {
  return (
    <View style={ui.separatorLabel}>
      <View style={ui.separatorLine} />
      <Text style={ui.muted}>{text}</Text>
      <View style={ui.separatorLine} />
    </View>
  );
}

export const ui = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  button: {
    minHeight: 48, borderRadius: 15, paddingVertical: 11, paddingHorizontal: 16,
    gap: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  primary: { backgroundColor: colors.forest },
  outline: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  buttonText: { fontSize: 15, fontFamily: fonts.strong, textAlign: 'center' },
  dim: { opacity: 0.6 },
  iconButton: {
    width: 45, height: 45, borderRadius: 15, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  title: { color: colors.ink, fontSize: 27, fontFamily: fonts.strong, letterSpacing: -0.9 },
  muted: { color: colors.muted, fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  label: { color: colors.ink, fontSize: 14, fontFamily: fonts.strong, lineHeight: 19 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  field: { gap: 6 },
  input: {
    color: colors.ink, backgroundColor: colors.white, minHeight: 50,
    borderRadius: 12, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 13,
    paddingVertical: 12, fontSize: 16, fontFamily: fonts.body,
  },
  multiline: { minHeight: 92, textAlignVertical: 'top' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  notice: {
    padding: 12, borderRadius: 12, backgroundColor: colors.leaf, overflow: 'hidden',
    color: colors.ink, fontSize: 14, lineHeight: 21,
  },
  error: { backgroundColor: '#F6DAD2', color: colors.danger },
  empty: {
    minHeight: 210, borderWidth: 1, borderColor: colors.line, borderRadius: 20, gap: 10,
    padding: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white,
  },
  emptyIcon: { width: 50, height: 50, borderRadius: 18, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.ink, fontSize: 17, fontFamily: fonts.strong, textAlign: 'center' },
  backdrop: { flex: 1, backgroundColor: '#15251DBB', justifyContent: 'flex-end' },
  sheetFrame: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', justifyContent: 'flex-end' },
  sheet: { maxHeight: '94%', backgroundColor: colors.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  sheetHeader: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 9, flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'space-between' },
  sheetTitle: { color: colors.ink, fontSize: 23, fontFamily: fonts.strong, flex: 1 },
  sheetContent: { paddingHorizontal: 22, paddingTop: 9, paddingBottom: 28, gap: 14 },
  chip: { borderRadius: 30, backgroundColor: colors.lavender, paddingVertical: 5, paddingHorizontal: 9 },
  chipLabel: { color: colors.forest, fontSize: 12, fontFamily: fonts.strong },
  separatorLabel: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 3 },
  separatorLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
});
