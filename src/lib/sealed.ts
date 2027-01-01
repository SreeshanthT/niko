import { File } from 'expo-file-system';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { databaseFile } from '@/db/open';
import { passphrase } from './backup';

/**
 * A password-protected backup is a small SQLCipher database holding the backup
 * text. SQLCipher stretches the password (PBKDF2-HMAC-SHA512, 256,000 rounds),
 * encrypts with AES-256 and detects changes, all in native code.
 */
export const MIN_PASSWORD = 10;
const WORK = 'backup-work.db';

async function withWorkFile<T>(task: () => Promise<T>): Promise<T> {
  const clear = async () => { if (databaseFile(WORK).exists) await deleteDatabaseAsync(WORK); };
  await clear();
  try { return await task(); } finally { await clear(); }
}

/** Writes the encrypted backup to `target`. */
export const seal = (text: string, password: string, target: File): Promise<void> =>
  withWorkFile(async () => {
    const db = await openDatabaseAsync(WORK);
    try {
      await db.execAsync(`PRAGMA key = '${passphrase(password)}'`);
      // Without this check a build lacking SQLCipher would write a readable file.
      if (!(await db.getFirstAsync('PRAGMA cipher_version'))) throw new Error('This version of NiKo cannot encrypt backups.');
      await db.execAsync('PRAGMA journal_mode = DELETE; CREATE TABLE backup (json TEXT NOT NULL);');
      await db.runAsync('INSERT INTO backup (json) VALUES (?)', [text]);
    } finally { await db.closeAsync(); }
    await databaseFile(WORK).copy(target);
  });

export const unseal = (source: File, password: string): Promise<string> =>
  withWorkFile(async () => {
    await source.copy(databaseFile(WORK));
    const db = await openDatabaseAsync(WORK);
    try {
      await db.execAsync(`PRAGMA key = '${passphrase(password)}'`);
      const row = await db.getFirstAsync<{ json: string }>('SELECT json FROM backup');
      if (typeof row?.json !== 'string') throw new Error();
      return row.json;
    } catch {
      throw new Error('Wrong password, or this is not an undamaged NiKo backup.');
    } finally { await db.closeAsync(); }
  });
