import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

const folder = (name: string) => new Directory(Paths.cache, name);
function emptyFolder(name: string): Directory {
  const f = folder(name);
  if (f.exists) f.delete();
  f.create({ intermediates: true, idempotent: true });
  return f;
}

/**
 * Removes copies left from earlier exports. They cannot be deleted right after
 * sharing, because the receiving app may still be reading them.
 */
export function clearExports() {
  if (Platform.OS === 'web') return;
  for (const name of ['exports', 'imports']) {
    try { if (folder(name).exists) folder(name).delete(); } catch { /* Still in use. Tried again at the next start. */ }
  }
}

/**
 * Opens the share sheet, where the file can be saved to Files, Drive, mail and
 * so on. `write` fills the file, so its content never has to exist unencrypted.
 */
export async function shareFile(name: string, mimeType: string, write: (file: File) => Promise<void>) {
  const file = new File(emptyFolder('exports'), name);
  await write(file);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function shareText(name: string, text: string, mimeType: string) {
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
    a.download = name;
    a.click();
    return;
  }
  await shareFile(name, mimeType, async (file) => {
    file.create({ overwrite: true });
    await file.write(text);
  });
}

const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
export type Picked = { text: string } | { sealed: File };
/** Reads a plain backup, or hands back an encrypted one for its password. */
export async function pickBackup(): Promise<Picked | null> {
  const picked = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  if (asset.file) return { text: await asset.file.text() };
  const copy = new File(asset.uri); // the picker's own copy, not the original
  try {
    if ((asset.size ?? copy.size ?? 0) > MAX_BACKUP_BYTES) throw new Error('This file is too large to be a NiKo backup.');
    if ((await copy.slice(0, 1).arrayBuffer().then((b) => new Uint8Array(b)[0])) === 0x7b /* { */) return { text: await copy.text() };
    const sealed = new File(emptyFolder('imports'), 'backup.niko');
    await copy.copy(sealed);
    return { sealed };
  } finally { copy.delete(); }
}
