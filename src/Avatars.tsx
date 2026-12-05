import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, ui } from './ui';

export const avatars = [
  { image: require('../assets/design/avatar-first.png'), name: '밤톨' },
  { image: require('../assets/design/avatar-second.png'), name: '단풍' },
  { image: require('../assets/design/avatar-dog.png'), name: '강아지' },
  { image: require('../assets/design/icon-acorn.png'), name: '도토리' },
] as const;

export function Avatar({ index, large = false }: { index: number; large?: boolean }) {
  const choice = avatars[index] ?? avatars[0];
  return (
    <View style={[styles.avatar, large && styles.large]}>
      <Image source={choice.image} resizeMode="cover" style={StyleSheet.absoluteFill} />
    </View>
  );
}

export function AvatarPicker({ title, active, select }: { title: string; active: number; select: (index: number) => void }) {
  return (
    <View style={styles.group}>
      <Text style={ui.label}>{title}</Text>
      <View style={styles.choices}>
        {avatars.map(({ name }, index) => (
          <Pressable key={name} accessibilityRole="button" accessibilityLabel={`${title} ${name}`}
            accessibilityState={{ selected: index === active }}
            onPress={() => select(index)} style={[styles.option, index === active && styles.selected]}>
            <Avatar index={index} />
            <Text style={ui.muted}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: 20, width: 40, height: 40, overflow: 'hidden', backgroundColor: colors.lavender },
  large: { borderRadius: 19, width: 53, height: 53 },
  group: { gap: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  option: { minWidth: 52, gap: 3, padding: 5, borderRadius: 17, borderWidth: 1, borderColor: 'transparent', alignItems: 'center' },
  selected: { borderColor: colors.forest, backgroundColor: colors.white },
});
