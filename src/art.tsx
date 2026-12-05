import { Image, StyleSheet, type ImageSourcePropType } from 'react-native';

export const art = {
  tree: require('../assets/design/forest-home-v2.png'),
  celebration: require('../assets/design/forest-tree-v2.png'),
  coupleCard: require('../assets/design/couple-card-v2.png'),
  coupleRest: require('../assets/design/couple-at-rest.png'),
  portrait: require('../assets/design/couple-portrait.png'),
  cloud: require('../assets/design/cloud.png'),
  home: require('../assets/design/icon-home.png'),
  calendar: require('../assets/design/icon-calendar.png'),
  treeIcon: require('../assets/design/icon-tree.png'),
  diary: require('../assets/design/icon-diary.png'),
  acorn: require('../assets/design/icon-acorn.png'),
  camera: require('../assets/design/icon-camera.png'),
  settings: require('../assets/design/icon-settings.png'),
  bell: require('../assets/design/icon-bell.png'),
  coverCouple: require('../assets/design/diary-cover-couple.png'),
  coverHills: require('../assets/design/diary-cover-hills.png'),
  polaroid: require('../assets/design/blank-polaroid.png'),
  wishBox: require('../assets/design/wish-box.png'),
  logo: require('../assets/design/logo-v2.png'),
  splashLandscape: require('../assets/design/splash-landscape.png'),
  coverNight: require('../assets/design/diary-cover-night.png'),
} as const;

export function Drawing({ source, size = 27 }: { source: ImageSourcePropType; size?: number }) {
  return <Image accessible={false} source={source} resizeMode="contain" style={[styles.drawing, { width: size, height: size }]} />;
}

const styles = StyleSheet.create({ drawing: { flexShrink: 0 } });
