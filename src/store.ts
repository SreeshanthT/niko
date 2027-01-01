import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { commit, load, replaceAll, type Db, type Op } from '@/db/database';
import { eraseUnreadable, KeyLostError, open } from '@/db/open';
import { setting } from '@/lib/calc';
import { formatCompact, formatMoney, type CurrencyCode } from '@/lib/money';
import { showError } from '@/lib/dialogs';
import { clearExports } from '@/lib/files';
import type { Data } from '@/lib/types';

type State = {
  status: 'loading' | 'ready' | 'failed';
  error: string;
  /** The stored data can never be opened again, so starting over is the only way on. */
  keyLost: boolean;
  data: Data;
  start(): Promise<void>;
  startOver(): Promise<void>;
  /** Saves to disk first, then updates the screen. Returns false if it failed. */
  save(...ops: Op[]): Promise<boolean>;
  restore(data: Data): Promise<void>;
};

const empty: Data = { accounts: [], categories: [], transactions: [], budgets: [], investments: [], earmarks: [], plans: [], planItems: [], settings: [] };
let db: Db;
let queue: Promise<unknown> = Promise.resolve();
/** One write at a time: SQLite transactions on a shared connection must not overlap. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

function applyOps(data: Data, ops: Op[]): Data {
  const next = { ...data } as Record<string, { id: string }[]>;
  for (const op of ops) {
    if ('remove' in op) next[op.remove] = next[op.remove].filter((r) => r.id !== op.id);
    else {
      const rows = next[op.put];
      const at = rows.findIndex((r) => r.id === op.row.id);
      next[op.put] = at < 0 ? [...rows, op.row] : rows.map((r, i) => (i === at ? op.row : r));
    }
  }
  return next as unknown as Data;
}

export const useStore = create<State>((set, get) => ({
  status: 'loading',
  error: '',
  keyLost: false,
  data: empty,
  async start() {
    try {
      set({ status: 'loading' });
      db ??= await open();
      clearExports();
      set({ data: await load(db), status: 'ready' });
    } catch (e) {
      set({ status: 'failed', keyLost: e instanceof KeyLostError, error: e instanceof Error ? e.message : String(e) });
    }
  },
  async startOver() {
    try {
      await eraseUnreadable();
    } catch (e) {
      return showError('NiKo could not start again', e);
    }
    await get().start();
  },
  async save(...ops) {
    try {
      await enqueue(() => commit(db, ops));
      set({ data: applyOps(get().data, ops) });
      return true;
    } catch (e) {
      showError('That was not saved', e);
      return false;
    }
  },
  async restore(backup) {
    // A backup must not switch this phone's app lock on or off.
    const data: Data = { ...backup, settings: [...backup.settings.filter((s) => s.id !== 'lock'), ...get().data.settings.filter((s) => s.id === 'lock')] };
    await enqueue(() => replaceAll(db, data));
    set({ data });
  },
}));

export const useData = () => useStore((s) => s.data);
export const save = (...ops: Op[]) => useStore.getState().save(...ops);
export const newId = () => randomUUID();
export const nowIso = () => new Date().toISOString();

export function useMoney() {
  const currency = useStore((s) => (setting(s.data, 'currency') ?? 'INR') as CurrencyCode);
  return {
    currency,
    money: (n: number, opts?: { sign?: boolean }) => formatMoney(n, currency, opts),
    compact: (n: number) => formatCompact(n, currency),
  };
}
