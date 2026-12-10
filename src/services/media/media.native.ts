import { Directory, File, Paths } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { assetName, mediaMax } from './media-types';

const root = new Directory(Paths.document, 'daytwo-media');

function fileFor(id: string, mime: string) {
  return new File(root, assetName(id, mime));
}

export async function storeAsset(asset: ImagePickerAsset, id: string, mime: string) {
  root.create({ idempotent: true, intermediates: true });
  const file = fileFor(id, mime);
  const source = new File(asset.uri);
  if (source.size > mediaMax) throw new Error('파일은 25MB까지 첨부할 수 있어요.');
  source.copy(file);
}

export async function readAsset(id: string, mime: string) {
  return fileFor(id, mime).arrayBuffer();
}

export async function removeAsset(id: string, mime: string) {
  const file = fileFor(id, mime);
  if (file.exists) file.delete();
}

export async function writeAsset(bytes: ArrayBuffer, id: string, mime: string) {
  root.create({ idempotent: true, intermediates: true });
  fileFor(id, mime).write(new Uint8Array(bytes));
}

export async function localSource(id: string, mime: string) {
  const file = fileFor(id, mime);
  if (!file.exists) throw new Error('기기에 저장된 파일을 찾을 수 없어요.');
  return file.uri;
}

export async function remoteSource(source: { uri: string; headers: Record<string, string> }) {
  return source;
}

export function releaseSource(uri: string) {
  void uri;
}
