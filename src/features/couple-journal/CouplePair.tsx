import { Image, StyleSheet, View } from 'react-native';
import { StudioAvatar } from '../avatar/avatarStudio';
import { useLayout } from '../../shared/ui/ui';
import type { CoupleJournal, PersonIndex } from './coupleJournal';

export const spaceBackgroundAsset = require('../../../assets/design/pink-home/space-bg.png');
const homeAvatars = [
  require('../../../assets/design/pink-home/avatar-male.png'),
  require('../../../assets/design/pink-home/avatar-female.png'),
];
const STAGE_RATIO = 1024 / 535;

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
  const lowLandscape = columns && height < 500;
  const outfitSet = data.outfitSets?.[owner];
  const pairLooks = [outfitSet?.male, outfitSet?.female] as const;
  const rawBg = outfitSet?.background ?? 'space';
  const showSpaceBg = rawBg === 'space';
  const setBg = !showSpaceBg && rawBg !== 'transparent' ? rawBg : undefined;

  const maxStageWidth = columns ? Math.min(width * 0.48, 380) : Math.min(width - (small ? 12 : 8), 420);
  const stageWidth = lowLandscape ? Math.min(maxStageWidth, 260) : small ? Math.min(maxStageWidth, 356) : maxStageWidth;
  const stageHeight = Math.round(stageWidth / STAGE_RATIO);
  const avatarWidth = Math.round(stageWidth * (showSpaceBg ? 0.255 : 0.285));
  const avatarHeight = Math.round(avatarWidth * 1.24);
  const avatarBottom = Math.round(stageHeight * (showSpaceBg ? 0.19 : 0.06));
  const avatarGap = Math.round(stageWidth * 0.025);

  return (
    <View
      style={[
        styles.stage,
        { width: stageWidth, height: stageHeight },
        small && styles.galleryStage,
        lowLandscape && styles.stageLandscape,
        setBg ? [styles.stageFramed, { backgroundColor: setBg }] : undefined,
      ]}
      accessible={false}
    >
      {showSpaceBg && (
        <Image source={spaceBackgroundAsset} resizeMode="contain" style={styles.spaceBg} />
      )}
      <View style={[styles.pairRow, { bottom: avatarBottom, gap: avatarGap }]}>
        {([0, 1] as const).map((index) => {
          const look = pairLooks[index];
          return (
            <View key={index} style={{ width: avatarWidth, height: avatarHeight }}>
              {!look ? (
                <Image source={homeAvatars[index]} resizeMode="contain" style={styles.homeAvatar} />
              ) : (
                <StudioAvatar look={look} opaqueBackdrop={showSpaceBg} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignSelf: 'center',
    position: 'relative',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginVertical: 2,
  },
  stageFramed: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  stageLandscape: {
    marginVertical: 0,
  },
  galleryStage: {
    marginTop: 6,
    marginBottom: 8,
  },
  spaceBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  pairRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  homeAvatar: {
    width: '100%',
    height: '100%',
  },
});
