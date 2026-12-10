import { Image, StyleSheet, View } from 'react-native';
import { StudioAvatar } from '../avatar/avatarStudio';
import { useLayout } from '../../shared/ui/ui';
import type { CoupleJournal, PersonIndex } from './coupleJournal';

const homeAvatars = [
  require('../../../assets/design/pink-home/avatar-male.png'),
  require('../../../assets/design/pink-home/avatar-female.png'),
];

export function CouplePair({
  data,
  owner,
  small = false,
}: {
  data: CoupleJournal;
  owner: PersonIndex;
  small?: boolean;
}) {
  const { columns, height, width } = useLayout();
  const scale = Math.min(1.06, width / 412);
  const lowLandscape = columns && height < 500;
  const size = lowLandscape ? 78 : (small ? 91 : 121) * scale;
  const outfitSet = data.outfitSets?.[owner];
  const pairLooks = [outfitSet?.male, outfitSet?.female] as const;
  const setBg = outfitSet?.background && outfitSet.background !== 'transparent' ? outfitSet.background : undefined;

  return (
    <View
      style={[
        styles.pair,
        small && styles.galleryPair,
        lowLandscape && styles.pairLandscape,
        setBg ? [styles.pairFramed, { backgroundColor: setBg }] : undefined,
      ]}
      accessible={false}
    >
      {([0, 1] as const).map((index) => {
        const look = pairLooks[index];
        return (
          <View
            key={index}
            style={{
              width: size,
              height: size * 1.24,
              borderRadius: 14,
              overflow: 'hidden',
            }}
          >
            {!look ? (
              <Image source={homeAvatars[index]} resizeMode="contain" style={styles.homeAvatar} />
            ) : (
              <StudioAvatar look={look} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  pairFramed: { borderRadius: 20, marginHorizontal: 16, paddingHorizontal: 12 },
  pairLandscape: { paddingVertical: 4 },
  homeAvatar: { width: '100%', height: '100%' },
  galleryPair: { paddingTop: 22, paddingBottom: 20 },
});
