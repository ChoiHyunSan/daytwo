import { useId, type Ref } from 'react';
import Svg, { Defs, Ellipse, G, Image, Mask, Path, Rect } from 'react-native-svg';
import type { AvatarKit, StudioAvatarLook } from '../../shared/domain/model';

export const studioWidth = 1080;
export const studioHeight = 1337;
const fullCanvas = `0 0 ${studioWidth} ${studioHeight}`;

export const studioSections = [
  ['bang', '앞머리'], ['side', '옆머리'], ['eye', '눈'], ['brow', '눈썹'],
  ['mouth', '입'], ['top', '상의'], ['bottom', '하의'],
] as const;

export type StudioSection = typeof studioSections[number][0];
type Tile = { x: number; y: number; width: number; height: number; uri: string };
type Part = { id: string; label: string; art: Tile; thumb: string; mask?: Tile; face?: string };
type Catalog = {
  body: Tile;
  faces: Record<string, Tile>;
  defaults: { shortHair: StudioAvatarLook['studio']; longHair?: StudioAvatarLook['studio'] };
  groups: Record<StudioSection, Part[]>;
};
const catalogs: Record<AvatarKit, Catalog> = {
  female: require('../../../assets/wardrobe/catalog.generated.json'),
  male: require('../../../assets/wardrobe/male/catalog.generated.json'),
};

export function studioKit(look: StudioAvatarLook): AvatarKit {
  // Saved outfits from before the male kit always used the original catalog.
  return look.kit === 'male' ? 'male' : 'female';
}

export function studioParts(look: StudioAvatarLook) {
  return catalogs[studioKit(look)].groups;
}

export function studioDefault(avatar: number, kit: AvatarKit = avatar === 1 ? 'female' : 'male'): StudioAvatarLook {
  const defaults = catalogs[kit].defaults;
  return { kit, studio: avatar === 1 ? defaults.longHair ?? defaults.shortHair : defaults.shortHair };
}

function findPart(catalog: Catalog, section: StudioSection, selection: unknown) {
  // The initial v4 demo used the original catalog position. Resolve that position to its original ID.
  const id = typeof selection === 'number' ? `${section}-${String(selection + 1).padStart(2, '0')}` : selection;
  return catalog.groups[section].find((part) => part.id === id);
}

export function resolveStudioLook(look: StudioAvatarLook, avatar: number): StudioAvatarLook {
  const kit = studioKit(look);
  const catalog = catalogs[kit];
  const defaults = studioDefault(avatar, kit).studio;
  const studio = { ...defaults };
  for (const [section] of studioSections) {
    if (section === 'brow') {
      studio.brow = look.studio.brow === null || (look.studio.brow as unknown) === -1
        ? null : findPart(catalog, 'brow', look.studio.brow)?.id ?? defaults.brow;
    } else {
      studio[section] = findPart(catalog, section, look.studio[section])?.id ?? defaults[section];
    }
  }
  return { kit, studio };
}

function Layer({ tile }: { tile: Tile }) {
  const { x, y, width, height, uri } = tile;
  return <Image x={x} y={y} width={width} height={height} href={{ uri }} preserveAspectRatio="none" />;
}

function Cutout({ id, tile }: { id: string; tile: Tile }) {
  const { x, y, width, height } = tile;
  return (
    <Mask id={id} x={0} y={0} width={studioWidth} height={studioHeight} maskUnits="userSpaceOnUse" maskType="alpha">
      <Path fill="white" fillRule="evenodd"
        d={`M0 0H${studioWidth}V${studioHeight}H0Z M${x} ${y}h${width}v${height}h-${width}Z`} />
      <Layer tile={tile} />
    </Mask>
  );
}

export function StudioAvatar({
  look,
  small,
  opaqueBackdrop = false,
  svgRef,
}: {
  look: StudioAvatarLook;
  small?: boolean;
  opaqueBackdrop?: boolean;
  svgRef?: Ref<Svg>;
}) {
  const instance = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (section: StudioSection) => `studio-${instance}-${section}`;
  const useMask = (section: StudioSection) => `url(#${id(section)})`;
  const { studio } = resolveStudioLook(look, 0);
  const kit = studioKit(look);
  const catalog = catalogs[kit];
  const part = (section: StudioSection) => findPart(catalog, section, studio[section]);
  const bangs = part('bang');
  const side = part('side');
  const eyes = part('eye');
  const brow = part('brow');
  const mouth = part('mouth');
  const top = part('top');
  const bottom = part('bottom');
  const face = (side?.face && catalog.faces[side.face]) || Object.values(catalog.faces)[0];
  const masked = (section: StudioSection, part: Part | undefined) => part?.mask ? useMask(section) : undefined;

  const features = <>
    {brow && <Layer tile={brow.art} />}
    {eyes && <Layer tile={eyes.art} />}
  </>;
  const head = <>
    <G mask={masked('side', side)}>
      <G mask={masked('bang', bangs)}><Layer tile={face} /></G>
    </G>
    {side && <Layer tile={side.art} />}
    {kit === 'male' ? <G mask={masked('bang', bangs)}>{features}</G> : features}
    {mouth && <Layer tile={mouth.art} />}
    {bangs && <Layer tile={bangs.art} />}
  </>;

  return (
    <Svg ref={svgRef} width="100%" height="100%" viewBox={small ? (kit === 'male' ? '120 28 820 825' : '240 170 600 640') : fullCanvas} accessible={false}>
      <Defs>
        {side?.mask && <Cutout id={id('side')} tile={side.mask} />}
        {bangs?.mask && <Cutout id={id('bang')} tile={bangs.mask} />}
        {bottom?.mask && <Cutout id={id('bottom')} tile={bottom.mask} />}
        {top?.mask && <Cutout id={id('top')} tile={top.mask} />}
      </Defs>
      {opaqueBackdrop && (
        <G fill="#FFFFFF">
          {kit === 'male' ? (
            <>
              <Ellipse cx={505} cy={475} rx={290} ry={245} />
              <Rect x={345} y={730} width={380} height={445} rx={85} />
            </>
          ) : (
            <>
              <Ellipse cx={515} cy={530} rx={245} ry={210} />
              <Rect x={365} y={760} width={335} height={375} rx={80} />
            </>
          )}
        </G>
      )}
      <G mask={masked('top', top)}>
        <G mask={masked('bottom', bottom)}>
          <Layer tile={catalog.body} />
          {kit === 'female' && head}
        </G>
        {bottom && <Layer tile={bottom.art} />}
      </G>
      {top && <Layer tile={top.art} />}
      {kit === 'male' && head}
    </Svg>
  );
}
