import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

const exportsFolder = () => new Directory(Paths.cache, 'exports');

/**
 * Removes copies left from earlier exports. They cannot be deleted right after
 * sharing, because the receiving app may still be reading them.
 */
export function clearExports() {
  if (Platform.OS === 'web') return;
  try {
    const folder = exportsFolder();
    if (folder.exists) folder.delete();
  } catch { /* Nothing to clear, or the system is still using it. Tried again next time. */ }
}

/** Opens the share sheet, where the file can be saved to Files, Drive, mail and so on. */
export async function shareText(name: string, text: string, mimeType: string) {
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
    a.download = name;
    a.click();
    return;
  }
  clearExports();
  const folder = exportsFolder();
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, name);
  file.create({ overwrite: true });
  await file.write(text);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
export async function pickText(): Promise<string | null> {
  const picked = await getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const copy = asset.file ? null : new File(asset.uri);
  try {
    if ((asset.size ?? 0) > MAX_BACKUP_BYTES) throw new Error('This file is too large to be a NiKo backup.');
    return await (asset.file ? asset.file.text() : copy!.text());
  } finally { copy?.delete(); } // the picker's own copy, not the original
}
