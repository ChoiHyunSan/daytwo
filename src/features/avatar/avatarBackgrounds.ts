import type { ImageSourcePropType } from 'react-native';

export const illustratedBackgrounds: Record<string, ImageSourcePropType> = {
  space: require('../../../assets/design/backgrounds/space.png'),
  cat: require('../../../assets/design/backgrounds/cat.png'),
  apple: require('../../../assets/design/backgrounds/apple.png'),
  sea: require('../../../assets/design/backgrounds/sea.png'),
};

export const avatarBackgrounds = [
  { label: '우주', value: 'space', kind: 'image' as const },
  { label: '고양이', value: 'cat', kind: 'image' as const },
  { label: '사과', value: 'apple', kind: 'image' as const },
  { label: '바다', value: 'sea', kind: 'image' as const },
  { label: '기본 배경', value: 'transparent', kind: 'solid' as const },
  { label: '분홍 배경', value: '#FFF0F6', kind: 'solid' as const },
  { label: '보라 배경', value: '#EFEBFF', kind: 'solid' as const },
  { label: '크림 배경', value: '#FFF7DB', kind: 'solid' as const },
  { label: '초록 배경', value: '#E6F6E8', kind: 'solid' as const },
] as const;

export function isIllustratedBackground(value?: string): value is keyof typeof illustratedBackgrounds {
  return Boolean(value && Object.prototype.hasOwnProperty.call(illustratedBackgrounds, value));
}
