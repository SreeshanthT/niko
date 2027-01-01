import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { commit, importInto, load, migrate, replaceAll, type Db } from '@/db/database';
import { DEFAULT_CATEGORIES } from '@/db/schema';
import { makeBackup, makeCsv, readBackup } from '@/lib/backup';
import { isSealed, seal, unseal } from '@/lib/encrypt';
import * as calc from '@/lib/calc';
import { addDays, addMonths, dayLabel, daysInMonth, isDay } from '@/lib/dates';
import { formatCompact, formatMoney, parseMoney, toInput } from '@/lib/money';
import type { Account, Data, Investment, Transaction } from '@/lib/types';

const R = (rupees: number) => Math.round(rupees * 100);
const acc = (id: string, type: Account['type'], opening: number): Account =>
  ({ id, name: id, type, openingBalance: R(opening), closed: 0, createdAt: '2026-01-01T00:00:00.000Z' });
let n = 0;
const tx = (type: Transaction['type'], rupees: number, day: string, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`, type, amount: R(rupees), day, accountId: 'sbi', toAccountId: null, categoryId: null,
  investmentId: null, planItemId: null, note: '', createdAt: `${day}T10:00:00.000Z`, ...extra,
});
const fund: Investment = {
  id: 'mf', name: 'Index fund', kind: 'mutual_fund', openingInvested: R(50000), value: R(60000),
  valuedAt: '2026-12-15T00:00:00.000Z', closed: 0, createdAt: '2026-01-01T00:00:00.000Z',
};
const base = (): Data => ({
  accounts: [acc('sbi', 'bank', 100000), acc('cash', 'cash', 2000), acc('card', 'card', -5000)],
  categories: DEFAULT_CATEGORIES, transactions: [], budgets: [], investments: [], earmarks: [], plans: [], planItems: [], settings: [],
});
const NOW = '2027-01-10';

describe('money', () => {
  test('Indian and western grouping', () => {
    expect(formatMoney(R(1234567.5))).toBe('₹12,34,567.50');
    expect(formatMoney(R(999))).toBe('₹999');
    expect(formatMoney(R(100000))).toBe('₹1,00,000');
    expect(formatMoney(-R(1234567), 'USD')).toBe('−$1,234,567');
    expect(formatMoney(5)).toBe('₹0.05');
  });
  test('compact never rounds up', () => {
    expect(formatCompact(R(199999))).toBe('₹1.99L');
    expect(formatCompact(R(13500000))).toBe('₹1.35Cr');
    expect(formatCompact(R(99999))).toBe('₹99,999');
    expect(formatCompact(R(115000))).toBe('₹1.15L');
  });
  test('parsing', () => {
    expect(parseMoney('1,23,456.5')).toBe(12345650);
    expect(parseMoney('19.99')).toBe(1999);
    expect(parseMoney('.5')).toBe(50);
    for (const bad of ['', '.', '1.234', 'abc', '-5', '1.2.3', '99999999999999']) expect(parseMoney(bad)).toBeNull();
    expect(parseMoney(toInput(1905))).toBe(1905);
  });
});

test('dates', () => {
  expect(addMonths('2027-01', -1)).toBe('2026-12');
  expect(addMonths('2026-11', 3)).toBe('2027-02');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(daysInMonth('2028-02')).toBe(29);
  expect(isDay('2027-02-30')).toBe(false);
  expect(dayLabel('2027-01-09', NOW)).toBe('Yesterday');
});

describe('balances', () => {
  test('every entry type moves the right accounts', () => {
    const d = base();
    d.investments = [fund];
    d.transactions = [
      tx('income', 50000, '2027-01-01'), tx('expense', 1200, '2027-01-02'),
      tx('expense', 800, '2027-01-02', { accountId: 'card' }),
      tx('transfer', 3000, '2027-01-03', { toAccountId: 'cash' }),
      tx('transfer', 5800, '2027-01-03', { toAccountId: 'card' }),
      tx('invest', 10000, '2027-01-04', { investmentId: 'mf' }),
      tx('redeem', 2000, '2027-01-05', { investmentId: 'mf' }),
      tx('adjust', -150, '2027-01-06', { accountId: 'cash' }),
    ];
    const b = calc.accountBalances(d);
    expect(b.get('sbi')).toBe(R(100000 + 50000 - 1200 - 3000 - 5800 - 10000 + 2000));
    expect(b.get('cash')).toBe(R(2000 + 3000 - 150));
    expect(b.get('card')).toBe(0);
    // Transfers, investments and corrections are not spending.
    expect(calc.monthSummary(d, '2027-01')).toMatchObject({ income: R(50000), spent: R(2000), invested: R(8000) });
  });
  test('moving money between pockets never changes net worth', () => {
    const d = base();
    d.investments = [fund];
    const before = calc.treasury(d, NOW).net;
    d.transactions = [tx('transfer', 500, NOW, { toAccountId: 'cash' }), tx('invest', 9000, NOW, { investmentId: 'mf' }), tx('redeem', 400, NOW, { investmentId: 'mf' })];
    expect(calc.treasury(d, NOW).net).toBe(before);
  });
  test('treasury parts add up, with the emergency fund carved out', () => {
    const d = base();
    d.investments = [fund];
    d.earmarks = [{ id: 'e1', source: 'account', sourceId: 'sbi', amount: R(40000) }, { id: 'e2', source: 'investment', sourceId: 'mf', amount: R(999999) }];
    const t = calc.treasury(d, NOW);
    expect(t).toMatchObject({ bank: R(60000), cash: R(2000), emergency: R(100000), invested: 0, owed: R(5000), free: R(57000) });
    expect(t.bank + t.cash + t.emergency + t.invested).toBe(t.owned);
    expect(calc.emergencyFund(d, NOW).funded).toBe(t.emergency);
  });
});

test('investment value adds money moved since the last valuation', () => {
  const s = calc.investmentStats(fund, [
    tx('invest', 5000, '2026-12-01', { investmentId: 'mf' }), // already inside the valuation
    tx('invest', 5000, '2026-12-20', { investmentId: 'mf' }),
    tx('redeem', 10000, '2026-12-21', { investmentId: 'mf' }),
  ]);
  expect(s).toMatchObject({ value: R(55000), invested: R(60000), withdrawn: R(10000), gain: R(5000) });
});

describe('budgets', () => {
  const d = base();
  d.budgets = [
    { id: 'b1', categoryId: 'cat-food', month: '2026-11', amount: R(3000) },
    { id: 'b2', categoryId: 'cat-food', month: '2027-01', amount: R(4400) },
    { id: 'b3', categoryId: 'cat-fun', month: '2026-11', amount: R(1000) },
    { id: 'b4', categoryId: 'cat-fun', month: '2026-12', amount: 0 },
  ];
  d.transactions = [tx('expense', 2200, '2027-01-05', { categoryId: 'cat-food' }), tx('expense', 700, '2027-01-05', { categoryId: 'cat-fun' })];
  test('limits carry forward until changed, zero ends them', () => {
    expect(calc.budgetsFor(d, '2026-10').size).toBe(0);
    expect(Object.fromEntries(calc.budgetsFor(d, '2026-12'))).toEqual({ 'cat-food': R(3000) });
    expect(calc.budgetsFor(d, '2027-03').get('cat-food')).toBe(R(4400));
  });
  test('per-day allowance counts today', () => {
    const p = calc.budgetProgress(d, '2027-01', NOW);
    expect(p).toMatchObject({ limit: R(4400), spent: R(2200), unbudgeted: R(700), daysLeft: 22, perDay: R(100) });
    expect(calc.budgetProgress(d, '2026-12', NOW).perDay).toBeNull();
  });
});

test('emergency need: history, then budget, then manual', () => {
  const d = base();
  expect(calc.emergencyFund(d, NOW)).toMatchObject({ basis: 'none', target: 0, covers: 0 });
  d.budgets = [{ id: 'b', categoryId: 'cat-home', month: '2027-01', amount: R(9000) }];
  expect(calc.essentialNeed(d, NOW)).toEqual({ amount: R(9000), basis: 'budget' });
  d.transactions = [
    tx('expense', 10000, '2026-12-02', { categoryId: 'cat-home' }), tx('expense', 9999, '2026-12-02', { categoryId: 'cat-fun' }),
    tx('expense', 20000, '2026-11-02', { categoryId: 'cat-home' }), tx('expense', 77777, '2027-01-02', { categoryId: 'cat-home' }),
  ];
  expect(calc.emergencyFund(d, NOW)).toMatchObject({ need: R(15000), basis: 'history', target: R(90000) });
  d.settings = [{ id: 'emergencyNeed', value: String(R(20000)) }, { id: 'emergencyMonths', value: '3' }];
  expect(calc.emergencyFund(d, NOW)).toMatchObject({ need: R(20000), basis: 'manual', target: R(60000) });
});

test('purchase plan', () => {
  const d = base();
  const plan = { id: 'p', name: 'Home office', budget: null, targetDay: '2027-04-01', done: 0 as const, createdAt: '' };
  const item = (id: string, budget: number) => ({ id, planId: 'p', name: id, budget: R(budget), priority: 'must' as const, createdAt: '' });
  d.plans = [plan];
  d.planItems = [item('desk', 9000), item('chair', 12000)];
  d.transactions = [tx('expense', 9500, NOW, { planItemId: 'desk' })];
  expect(calc.planStats(d, plan, NOW)).toMatchObject({
    budget: R(21000), spent: R(9500), remaining: R(12000), forecast: R(21500), bought: 1, count: 2, perMonth: R(4000),
  });
});

function nodeDb(): Db {
  const raw = new DatabaseSync(':memory:');
  return {
    execAsync: async (s) => raw.exec(s),
    runAsync: async (s, p) => raw.prepare(s).run(...p),
    getAllAsync: async <T,>(s: string) => raw.prepare(s).all().map((r) => ({ ...r })) as T[],
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try { await task(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
}

describe('database', () => {
  test('migrates once, saves, updates and removes', async () => {
    const db = nodeDb();
    await migrate(db);
    await migrate(db);
    expect((await load(db)).categories).toHaveLength(DEFAULT_CATEGORIES.length);
    const a = acc('sbi', 'bank', 10);
    const t = tx('expense', 5, NOW);
    await commit(db, [{ put: 'accounts', row: a }, { put: 'transactions', row: t }]);
    await commit(db, [{ put: 'accounts', row: { ...a, name: 'SBI' } }]);
    let d = await load(db);
    expect(d.accounts).toEqual([{ ...a, name: 'SBI' }]);
    expect(d.transactions).toEqual([t]);
    await expect(commit(db, [{ remove: 'accounts', id: 'sbi' }])).rejects.toThrow(); // still has entries
    await commit(db, [{ remove: 'transactions', id: t.id }, { remove: 'accounts', id: 'sbi' }]);
    d = await load(db);
    expect(d.accounts).toHaveLength(0);
  });
  test('a failed change leaves nothing behind', async () => {
    const db = nodeDb();
    await migrate(db);
    await expect(commit(db, [{ put: 'accounts', row: acc('x', 'bank', 1) }, { put: 'transactions', row: tx('expense', 0, NOW, { accountId: 'x' }) }])).rejects.toThrow();
    await expect(commit(db, [{ put: 'accounts', row: acc('x', 'bank', 1) }, { put: 'transactions', row: tx('transfer', 5, NOW, { accountId: 'x', toAccountId: 'x' }) }])).rejects.toThrow();
    expect((await load(db)).accounts).toHaveLength(0);
  });
  test('backup restores everything; bad files are refused', async () => {
    const d = base();
    d.investments = [fund];
    d.plans = [{ id: 'p', name: 'Trip', budget: null, targetDay: null, done: 0, createdAt: 'x' }];
    d.planItems = [{ id: 'i', planId: 'p', name: 'Bag', budget: 100, priority: 'nice', createdAt: 'x' }];
    d.transactions = [tx('expense', 5, NOW, { planItemId: 'i', note: '=SUM(A1)' })];
    d.budgets = [{ id: 'b', categoryId: 'cat-food', month: '2027-01', amount: 5 }];
    d.earmarks = [{ id: 'e', source: 'account', sourceId: 'sbi', amount: 5 }];
    d.settings = [{ id: 'currency', value: 'INR' }];
    const db = nodeDb();
    await migrate(db);
    await replaceAll(db, readBackup(makeBackup(d)).data);
    await replaceAll(db, readBackup(makeBackup(d)).data);
    expect(await load(db)).toEqual(d);
    expect(makeCsv(d)).toContain(`"'=SUM(A1)"`);
    for (const bad of ['nope', '{}', '{"app":"NiKo","version":1,"data":{}}', makeBackup({ ...d, transactions: [{ ...d.transactions[0], amount: 1.5 }] }), makeBackup(d).replace('"version": 1', '"version": 99')]) {
      expect(() => readBackup(bad)).toThrow();
    }
  });
  test('moving to encrypted storage copies once and never overwrites', async () => {
    const [old, target] = [nodeDb(), nodeDb()];
    await migrate(old);
    await migrate(target);
    await commit(old, [{ put: 'accounts', row: acc('sbi', 'bank', 10) }, { put: 'transactions', row: tx('expense', 5, NOW) }]);
    await importInto(target, old);
    expect(await load(target)).toEqual(await load(old));
    await commit(target, [{ put: 'accounts', row: acc('new', 'bank', 1) }]);
    await importInto(target, old);
    expect((await load(target)).accounts).toHaveLength(2);
  });
});

test('encrypted backup opens only with its password and detects changes', async () => {
  const random = (n: number) => new Uint8Array(randomBytes(n));
  const text = makeBackup(base());
  const file = await seal(text, 'നികോ treasure chest', random);
  expect(isSealed(file)).toBe(true);
  expect(isSealed(text)).toBe(false);
  expect(file).not.toContain('sbi');
  expect(await unseal(file, 'നികോ treasure chest')).toBe(text);
  await expect(unseal(file, 'wrong password')).rejects.toThrow('Wrong password');
  const f = JSON.parse(file);
  f.data = (f.data[0] === '0' ? '1' : '0') + f.data.slice(1);
  await expect(unseal(JSON.stringify(f), 'നികോ treasure chest')).rejects.toThrow('Wrong password');
  await expect(unseal(JSON.stringify({ ...f, salt: 'zz' }), 'x')).rejects.toThrow('damaged');
  expect(await seal(text, 'നികോ treasure chest', random)).not.toBe(file);
}, 30000);
