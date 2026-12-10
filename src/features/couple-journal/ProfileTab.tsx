import { ChevronRight, Pencil } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, IconButton, ui } from '../../shared/ui/ui';
import { symbolPalette, type PersonIndex, type SymbolColors } from './coupleJournal';

export function ProfileRow({ title, open, last = false }: { title: string; open: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [styles.profileRow, last && styles.profileRowLast, pressed && ui.pressed]}
    >
      <Text numberOfLines={1} ellipsizeMode="tail" style={[ui.label, ui.grow]}>
        {title}
      </Text>
      <ChevronRight size={16} color={colors.muted} />
    </Pressable>
  );
}

export function ProfileTab({
  active,
  currentName,
  symbolColors,
  onEditName,
  onOpenWardrobe,
  onOpenPartnerGallery,
  onOpenColors,
  onOpenHelp,
}: {
  active: PersonIndex;
  currentName: string;
  symbolColors: SymbolColors;
  onEditName: () => void;
  onOpenWardrobe: () => void;
  onOpenPartnerGallery: () => void;
  onOpenColors: () => void;
  onOpenHelp: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.profileHead}>
        <View
          style={[
            styles.profileAvatar,
            {
              backgroundColor: symbolPalette[symbolColors[active]].fill,
              borderColor: symbolPalette[symbolColors[active]].ink,
            },
          ]}
        />
        <Text accessibilityRole="header" numberOfLines={1} ellipsizeMode="tail" style={styles.profileName}>
          {currentName}
        </Text>
        <IconButton label="프로필 이름 편집" icon={Pencil} onPress={onEditName} />
      </View>
      <View style={styles.profileList}>
        <ProfileRow title="아바타 꾸미기" open={onOpenWardrobe} />
        <ProfileRow title="파트너 데이로그" open={onOpenPartnerGallery} />
        <ProfileRow title="상징 색상 변경" open={onOpenColors} />
        <ProfileRow title="문의하기" last open={onOpenHelp} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 20 },
  profileHead: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 16 },
  profileAvatar: { width: 43, height: 43, borderRadius: 22, borderWidth: 1, flexShrink: 0 },
  profileName: { fontFamily: fonts.strong, fontSize: 22, color: colors.ink, letterSpacing: -0.3, flexShrink: 1 },
  profileList: {
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  profileRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  profileRowLast: { borderBottomWidth: 0 },
});
