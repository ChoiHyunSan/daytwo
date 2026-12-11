import type { Ref } from 'react';
import Svg, { Image } from 'react-native-svg';
import type { AvatarKit, StudioAvatarLook } from '../../shared/domain/model';

export const studioWidth = 1080;
export const studioHeight = 1337;
const fullCanvas = `0 0 ${studioWidth} ${studioHeight}`;

export const studioSections = [
  ['bang', '앞머리'],
  ['side', '옆머리'],
  ['eye', '눈'],
  ['brow', '눈썹'],
  ['mouth', '입'],
  ['blush', '볼터치'],
  ['top', '상의'],
  ['bottom', '하의'],
  ['outfit', '전신 의상'],
  ['shoe', '신발'],
  ['accessory', '악세사리'],
] as const;

export type StudioSection = typeof studioSections[number][0];

export const optionalStudioSections: ReadonlySet<StudioSection> = new Set([
  'brow',
  'blush',
  'outfit',
  'shoe',
  'accessory',
]);

type Tile = { x: number; y: number; width: number; height: number; uri: string };
type Part = { id: string; label: string; art: Tile; thumb: string; face?: string; hideHair?: boolean };
type ResolvedStudio = Required<StudioAvatarLook['studio']>;
type Catalog = {
  body: Tile;
  faces: Record<string, Tile>;
  defaults: { shortHair: ResolvedStudio; longHair?: ResolvedStudio };
  groups: Record<StudioSection, Part[]>;
};

const catalogCache: Partial<Record<AvatarKit, Catalog>> = {};

function getCatalog(kit: AvatarKit): Catalog {
  let cached = catalogCache[kit];
  if (!cached) {
    cached = kit === 'male'
      ? (require('../../../assets/wardrobe/male/catalog.generated.json') as Catalog)
      : (require('../../../assets/wardrobe/catalog.generated.json') as Catalog);
    catalogCache[kit] = cached;
  }
  return cached;
}

export function studioKit(look: StudioAvatarLook): AvatarKit {
  // Saved outfits from before the male kit always used the original catalog.
  return look.kit === 'male' ? 'male' : 'female';
}

export function studioParts(look: StudioAvatarLook) {
  return getCatalog(studioKit(look)).groups;
}

export function studioDefault(avatar: number, kit: AvatarKit = avatar === 1 ? 'female' : 'male'): StudioAvatarLook {
  const defaults = getCatalog(kit).defaults;
  return { kit, studio: { ...(avatar === 1 ? defaults.longHair ?? defaults.shortHair : defaults.shortHair) } };
}

function findPart(catalog: Catalog, section: StudioSection, selection: unknown) {
  if (selection == null) return undefined;
  // Legacy v4 numeric position compatibility
  const id = typeof selection === 'number' ? `${section}-${String(selection + 1).padStart(2, '0')}` : selection;
  return catalog.groups[section].find((part) => part.id === id);
}

export function resolveStudioLook(look: StudioAvatarLook, avatar: number): { kit: AvatarKit; studio: ResolvedStudio } {
  const kit = studioKit(look);
  const catalog = getCatalog(kit);
  const defaults = studioDefault(avatar, kit).studio as ResolvedStudio;
  const studio: Record<StudioSection, string | null> = { ...defaults };
  const raw = look.studio as Record<string, unknown>;
  for (const [section] of studioSections) {
    const value = raw[section];
    if (optionalStudioSections.has(section)) {
      if (value === null || value === undefined || value === -1) {
        studio[section] = value === undefined ? (defaults[section] ?? null) : null;
      } else {
        studio[section] = findPart(catalog, section, value)?.id ?? defaults[section] ?? null;
      }
    } else {
      studio[section] = findPart(catalog, section, value)?.id ?? defaults[section] ?? null;
    }
  }
  return { kit, studio: studio as ResolvedStudio };
}

export function isHairHiddenByAccessory(look: StudioAvatarLook): boolean {
  const { kit, studio } = resolveStudioLook(look, 0);
  const acc = findPart(getCatalog(kit), 'accessory', studio.accessory);
  return Boolean(acc?.hideHair);
}

export function isOutfitActive(look: StudioAvatarLook): boolean {
  const { kit, studio } = resolveStudioLook(look, 0);
  return Boolean(findPart(getCatalog(kit), 'outfit', studio.outfit));
}

function Layer({ tile }: { tile: Tile }) {
  const { x, y, width, height, uri } = tile;
  return <Image x={x} y={y} width={width} height={height} href={{ uri }} preserveAspectRatio="none" />;
}

export function StudioAvatar({
  look,
  small,
  svgRef,
}: {
  look: StudioAvatarLook;
  small?: boolean;
  svgRef?: Ref<Svg>;
}) {
  const { studio } = resolveStudioLook(look, 0);
  const kit = studioKit(look);
  const catalog = getCatalog(kit);
  const part = (section: StudioSection) => findPart(catalog, section, studio[section]);

  const side = part('side');
  const shoe = part('shoe');
  const bottom = part('bottom');
  const top = part('top');
  const outfit = part('outfit');
  const bangs = part('bang');
  const blush = part('blush');
  const mouth = part('mouth');
  const brow = part('brow');
  const eyes = part('eye');
  const accessory = part('accessory');

  // Auto-linked face: female side-1 -> face-01, side-2 -> face-02
  const face = (side?.face && catalog.faces[side.face]) || Object.values(catalog.faces)[0];
  // Cap hides bang & side non-destructively; full outfit hides top & bottom non-destructively
  const hideHair = Boolean(accessory?.hideHair);
  const hasOutfit = Boolean(outfit);

  return (
    <Svg
      ref={svgRef}
      width="100%"
      height="100%"
      viewBox={small ? '130 140 760 760' : fullCanvas}
      accessible={false}
    >
      {/* Layer order (bottom -> top): side -> body -> shoe -> bottom -> top|outfit -> face -> bang -> blush -> mouth -> brow -> eye -> accessory */}
      {!hideHair && side && <Layer tile={side.art} />}
      <Layer tile={catalog.body} />
      {shoe && <Layer tile={shoe.art} />}
      {!outfit && bottom && <Layer tile={bottom.art} />}
      {outfit ? <Layer tile={outfit.art} /> : top && <Layer tile={top.art} />}
      <Layer tile={face} />
      {!hideHair && bangs && <Layer tile={bangs.art} />}
      {blush && <Layer tile={blush.art} />}
      {mouth && <Layer tile={mouth.art} />}
      {brow && <Layer tile={brow.art} />}
      {eyes && <Layer tile={eyes.art} />}
      {accessory && <Layer tile={accessory.art} />}
    </Svg>
  );
}
