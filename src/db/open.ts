import { getRandomBytesAsync } from 'expo-crypto';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { defaultDatabaseDirectory, deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { importInto, migrate, type Db } from './database';

const PLAIN = 'niko.db';
const ENCRYPTED = 'niko-secure.db';
const KEY = 'niko.dbKey';
const KEY_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED };

/** The data is there but the key that opens it is not, so it can never be read again. */
export class KeyLostError extends Error {
  constructor() {
    super('The key that unlocks your data is missing from this phone, so the data cannot be read. Start again, then restore your last backup.');
  }
}

const asDb = (db: SQLiteDatabase) => db as unknown as Db;
/** Where SQLite keeps a database. Not available in the browser preview. */
export const databaseFile = (name: string) => {
  const dir = String(defaultDatabaseDirectory);
  return new File(dir.startsWith('file:') ? dir : `file://${dir}`, name);
};
const onDisk = (name: string) => databaseFile(name).exists;

/** False in Expo Go, whose SQLite silently ignores keys. */
export async function canEncrypt(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const probe = await openDatabaseAsync(':memory:');
  try {
    return !!(await probe.getFirstAsync('PRAGMA cipher_version'));
  } finally { await probe.closeAsync(); }
}

async function readKey(): Promise<string> {
  const saved = await SecureStore.getItemAsync(KEY, KEY_OPTIONS);
  if (saved) return saved;
  // Never make a new key for existing data: that would hide the real problem.
  if (onDisk(ENCRYPTED)) throw new KeyLostError();
  const key = [...(await getRandomBytesAsync(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY, key, KEY_OPTIONS);
  return key;
}

/**
 * Opens the database, encrypted with a random key held in the iOS Keychain or
 * Android Keystore. Data from version 1.0, which was not encrypted, is moved
 * across once and the old file is deleted.
 */
export async function open(): Promise<Db> {
  if (!(await canEncrypt())) {
    const db = asDb(await openDatabaseAsync(PLAIN));
    await migrate(db);
    return db;
  }
  const key = await readKey();
  if (!/^[0-9a-f]{64}$/.test(key)) throw new KeyLostError();
  const secure = await openDatabaseAsync(ENCRYPTED);
  try {
    await secure.execAsync(`PRAGMA key = "x'${key}'"`);
    await migrate(asDb(secure));
    if (onDisk(PLAIN)) {
      const old = await openDatabaseAsync(PLAIN);
      try { await importInto(asDb(secure), asDb(old)); } finally { await old.closeAsync(); }
      await deleteDatabaseAsync(PLAIN);
    }
  } catch (e) {
    await secure.closeAsync();
    throw e;
  }
  return asDb(secure);
}

/** Only for data whose key is lost. */
export async function eraseUnreadable(): Promise<void> {
  if (onDisk(ENCRYPTED)) await deleteDatabaseAsync(ENCRYPTED);
  await SecureStore.deleteItemAsync(KEY, KEY_OPTIONS);
}
