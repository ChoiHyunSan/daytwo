import { Directory } from 'expo-file-system';
import { Platform } from 'react-native';
import type Svg from 'react-native-svg';
import { studioHeight, studioWidth } from './avatarStudio';

export async function saveAvatarPng(svg: Svg) {
  const png = await new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('PNG render did not complete.')), 8000);
    svg.toDataURL((data) => {
      clearTimeout(timeout);
      if (data) resolve(data);
      else reject(new Error('PNG render returned no image.'));
    }, { width: studioWidth, height: studioHeight });
  });

  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = 'data:image/png;base64,' + png;
    link.download = 'daytwo-avatar.png';
    link.click();
    return true;
  }

  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (/cancel/i.test(String(error))) return false;
    throw error;
  }
  const file = directory.createFile(`daytwo-avatar-${Date.now()}.png`, 'image/png');
  try {
    file.write(png, { encoding: 'base64' });
  } catch (error) {
    try { file.delete(); } catch { /* Preserve the write error. */ }
    throw error;
  }
  return true;
}
