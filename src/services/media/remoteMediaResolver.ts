export type RemoteMediaSource = { uri: string; headers: Record<string, string> };
export type RemoteMediaResolver = (mediaId: string) => Promise<RemoteMediaSource | null>;

let activeResolver: RemoteMediaResolver | null = null;

export function setRemoteMediaResolver(resolver: RemoteMediaResolver | null) {
  activeResolver = resolver;
}

export async function resolveRemoteMedia(mediaId: string): Promise<RemoteMediaSource | null> {
  if (!activeResolver) return null;
  return activeResolver(mediaId);
}
