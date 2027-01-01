import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Password-protected backup: scrypt turns the password into a key, AES-256-GCM
 * encrypts the file and detects any change to it. The settings are OWASP's
 * scrypt recommendation with the least memory that suits a phone.
 */
const KDF = { N: 2 ** 15, r: 8, p: 3 } as const;
export const MIN_PASSWORD = 10;
type Progress = (fraction: number) => void;

// The same letter can be typed as different bytes on iOS and Android.
const derive = (password: string, salt: Uint8Array, onProgress?: Progress) =>
  scryptAsync(utf8ToBytes(password.normalize('NFKC')), salt, { ...KDF, dkLen: 32, asyncTick: 30, onProgress });

export async function seal(text: string, password: string, random: (n: number) => Uint8Array, onProgress?: Progress): Promise<string> {
  const salt = random(16);
  const nonce = random(12);
  const key = await derive(password, salt, onProgress);
  const data = gcm(key, nonce).encrypt(utf8ToBytes(text));
  return JSON.stringify({ app: 'NiKo', encrypted: 1, salt: bytesToHex(salt), nonce: bytesToHex(nonce), data: bytesToHex(data) });
}

export function isSealed(text: string): boolean {
  try {
    const f = JSON.parse(text);
    return f?.app === 'NiKo' && f.encrypted !== undefined;
  } catch { return false; }
}

export async function unseal(text: string, password: string, onProgress?: Progress): Promise<string> {
  const f = JSON.parse(text);
  if (f.encrypted !== 1) throw new Error('This backup is from a newer version of NiKo. Update the app, then restore it.');
  const hex = (v: unknown, length?: number) => typeof v === 'string' && v.length % 2 === 0 && /^[0-9a-f]+$/.test(v) && (!length || v.length === length);
  if (!hex(f.salt, 32) || !hex(f.nonce, 24) || !hex(f.data)) throw new Error('The backup is damaged.');
  const key = await derive(password, hexToBytes(f.salt), onProgress);
  try {
    return new TextDecoder().decode(gcm(key, hexToBytes(f.nonce)).decrypt(hexToBytes(f.data)));
  } catch { throw new Error('Wrong password, or the backup file was changed.'); }
}
