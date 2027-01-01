import { COLUMNS, DEFAULT_CATEGORIES, MIGRATIONS, TABLES } from './schema';
import type { Data, Row, TableName } from '@/lib/types';

/** The part of expo-sqlite NiKo uses, so tests can run on Node's own SQLite. */
export type Db = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};

export type Op =
  | { [T in TableName]: { put: T; row: Row<T> } }[TableName]
  | { remove: TableName; id: string };

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const [{ user_version: version }] = await db.getAllAsync<{ user_version: number }>('PRAGMA user_version');
  if (version > MIGRATIONS.length) throw new Error('This data was saved by a newer version of NiKo. Update the app to open it.');
  for (let v = version; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      if (v === 0) await apply(db, DEFAULT_CATEGORIES.map((row) => ({ put: 'categories', row })));
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

export async function load(db: Db): Promise<Data> {
  const out = {} as Record<TableName, unknown[]>;
  for (const t of TABLES) out[t] = await db.getAllAsync(`SELECT ${COLUMNS[t].join(', ')} FROM ${t}`);
  return out as Data;
}

async function apply(db: Db, ops: Op[]): Promise<void> {
  for (const op of ops) {
    if ('remove' in op) {
      await db.runAsync(`DELETE FROM ${op.remove} WHERE id = ?`, [op.id]);
      continue;
    }
    const cols = COLUMNS[op.put] as string[];
    const row = op.row as unknown as Record<string, string | number | null>;
    const updates = cols.filter((x) => x !== 'id').map((x) => `${x} = excluded.${x}`).join(', ');
    await db.runAsync(
      `INSERT INTO ${op.put} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
      cols.map((x) => row[x]),
    );
  }
}

/** All the changes land, or none do. */
export const commit = (db: Db, ops: Op[]): Promise<void> => db.withTransactionAsync(() => apply(db, ops));

export const replaceAll = (db: Db, data: Data): Promise<void> =>
  db.withTransactionAsync(async () => {
    for (const t of [...TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`, []);
    for (const t of TABLES) await apply(db, (data[t] as Row<TableName>[]).map((row) => ({ put: t, row }) as Op));
  });

/** Copies everything from an older database, unless the new one is already in use. */
export async function importInto(target: Db, old: Db): Promise<void> {
  const current = await load(target);
  if (current.accounts.length || current.investments.length || current.plans.length) return;
  await migrate(old);
  const data = await load(old);
  await replaceAll(target, data);
  const copy = await load(target);
  for (const t of TABLES) if (copy[t].length !== data[t].length) throw new Error('Your data could not be moved to encrypted storage. Nothing was deleted.');
}
