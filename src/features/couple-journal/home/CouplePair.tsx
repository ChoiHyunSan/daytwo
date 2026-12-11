import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { illustratedBackgrounds, isIllustratedBackground } from '../../avatar/avatarBackgrounds';
import { StudioAvatar } from '../../avatar/avatarStudio';
import { useLayout } from '../../../shared/ui/ui';
import type { CoupleJournal, PersonIndex } from '../coupleJournal';

const homeAvatars = [
  require('../../../../assets/design/avatars/default-male.png'),
  require('../../../../assets/design/avatars/default-female.png'),
];
const STAGE_RATIO = 1024 / 526;

export const CouplePair = memo(function CouplePair({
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
  const illustratedBg = isIllustratedBackground(rawBg) ? illustratedBackgrounds[rawBg] : undefined;
  const setBg = !illustratedBg && rawBg !== 'transparent' ? rawBg : undefined;

  const maxStageWidth = columns ? Math.min(width * 0.48, 380) : Math.min(width - (small ? 12 : 8), 420);
  const stageWidth = lowLandscape ? Math.min(maxStageWidth, 260) : small ? Math.min(maxStageWidth, 356) : maxStageWidth;
  const stageHeight = Math.round(stageWidth / STAGE_RATIO);
  const avatarWidth = Math.round(stageWidth * (illustratedBg ? 0.255 : 0.285));
  const avatarHeight = Math.round(avatarWidth * 1.24);
  const avatarBottom = Math.round(stageHeight * (illustratedBg ? 0.19 : 0.06));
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
      {illustratedBg && (
        <Image source={illustratedBg} resizeMode="contain" style={styles.illustratedBg} />
      )}
      <View style={[styles.pairRow, { bottom: avatarBottom, gap: avatarGap }]}>
        {([0, 1] as const).map((index) => {
          const look = pairLooks[index];
          return (
            <View key={index} style={{ width: avatarWidth, height: avatarHeight }}>
              {!look ? (
                <Image source={homeAvatars[index]} resizeMode="contain" style={styles.homeAvatar} />
              ) : (
                <StudioAvatar look={look} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
});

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
  illustratedBg: {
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
