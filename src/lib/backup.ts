import { COLUMNS, MIGRATIONS, TABLES } from '@/db/schema';
import { isDay } from './dates';
import { toInput } from './money';
import type { Data } from './types';

const NULLABLE = new Set(['toAccountId', 'categoryId', 'investmentId', 'planItemId', 'targetDay', 'plans.budget']);
const INTEGER = new Set(['openingBalance', 'closed', 'essential', 'hidden', 'amount', 'budget', 'openingInvested', 'value', 'done']);

export const makeBackup = (data: Data, now = new Date()): string =>
  JSON.stringify({ app: 'NiKo', version: MIGRATIONS.length, savedAt: now.toISOString(), data }, null, 1);

/** Checks a backup file before anything on the phone is touched. */
export function readBackup(text: string): { data: Data; savedAt: string } {
  let file: any;
  try { file = JSON.parse(text); } catch { throw new Error('This file is not a NiKo backup.'); }
  if (file?.app !== 'NiKo' || typeof file.data !== 'object' || !file.data) throw new Error('This file is not a NiKo backup.');
  if (file.version > MIGRATIONS.length) throw new Error('This backup is from a newer version of NiKo. Update the app, then restore it.');
  const data = {} as Record<string, unknown[]>;
  for (const t of TABLES) {
    const rows = file.data[t];
    if (!Array.isArray(rows)) throw new Error(`The backup is damaged: ${t} is missing.`);
    data[t] = rows.map((row: any) => {
      const clean: Record<string, unknown> = {};
      for (const col of COLUMNS[t] as string[]) {
        const v = row?.[col] ?? null;
        const number = INTEGER.has(col) && !(t === 'settings');
        const empty = v === null && (NULLABLE.has(col) || NULLABLE.has(`${t}.${col}`));
        const ok = empty || (number ? Number.isSafeInteger(v) : typeof v === 'string');
        const date = v === null || (col === 'day' || col === 'targetDay' ? isDay(v) : col === 'month' ? isDay(`${v}-01`) : col === 'valuedAt' ? !Number.isNaN(Date.parse(String(v))) : true);
        if (!ok || !date) throw new Error(`The backup is damaged: bad ${col} in ${t}.`);
        clean[col] = v;
      }
      return clean;
    });
  }
  return { data: data as unknown as Data, savedAt: String(file.savedAt ?? '') };
}

/** Quotes a cell, and stops spreadsheets from running text as a formula. */
const cell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
export function makeCsv(data: Data): string {
  const name = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? '';
  const rows = [...data.transactions].sort((a, b) => (a.day + a.createdAt < b.day + b.createdAt ? -1 : 1)).map((t) => [
    t.day, t.type, `${t.amount < 0 ? '-' : ''}${toInput(t.amount)}`,
    cell(name(data.accounts, t.accountId)), cell(name(data.accounts, t.toAccountId)),
    cell(name(data.categories, t.categoryId)), cell(name(data.investments, t.investmentId)),
    cell(name(data.planItems, t.planItemId)), cell(t.note),
  ].join(','));
  return ['Date,Type,Amount,Account,To account,Category,Investment,Planned item,Note', ...rows].join('\r\n');
}

/**
 * The same letter can be typed as different bytes on iOS and Android, so it is
 * normalised first. Hex keeps quotes and SQLCipher's raw-key syntax out of the SQL.
 */
export const passphrase = (password: string): string =>
  [...new TextEncoder().encode(password.normalize('NFKC'))].map((b) => b.toString(16).padStart(2, '0')).join('');
