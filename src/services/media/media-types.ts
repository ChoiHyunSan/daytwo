import type { ImagePickerAsset } from 'expo-image-picker';

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp',
  'image/heic': 'heic', 'image/heif': 'heic', 'image/avif': 'avif',
  'video/mp4': 'mp4', 'video/quicktime': 'mov',
};

const mimeByExtension: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', heic: 'image/heic', heif: 'image/heic',
  avif: 'image/avif', mp4: 'video/mp4', mov: 'video/quicktime',
};

export const mediaMax = 25 * 1024 * 1024;

export function assetMime(asset: ImagePickerAsset) {
  const ext = (asset.fileName || asset.uri).split('.').at(-1)?.toLowerCase() ?? '';
  const mime = asset.mimeType && Object.hasOwn(extensions, asset.mimeType) ? asset.mimeType : mimeByExtension[ext];
  if (!mime || (asset.fileSize ?? 0) > mediaMax) throw new Error('지원되는 사진이나 25MB 이하 영상을 선택해 주세요.');
  return mime === 'image/heif' ? 'image/heic' : mime;
}

export function assetName(id: string, mime: string) {
  return `${id}.${extensions[mime]}`;
}
