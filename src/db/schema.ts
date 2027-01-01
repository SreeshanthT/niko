import type { Data, TableName } from '@/lib/types';

/** Append a new entry to change the schema. Never edit one that has shipped. */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE accounts (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('bank','cash','wallet','card')),
    openingBalance INTEGER NOT NULL, closed INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL
  );
  CREATE TABLE categories (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
    icon TEXT NOT NULL, essential INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE investments (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL,
    openingInvested INTEGER NOT NULL CHECK (openingInvested >= 0), value INTEGER NOT NULL CHECK (value >= 0),
    valuedAt TEXT NOT NULL, closed INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL
  );
  CREATE TABLE plans (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, budget INTEGER CHECK (budget IS NULL OR budget > 0),
    targetDay TEXT, done INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL
  );
  CREATE TABLE planItems (
    id TEXT PRIMARY KEY NOT NULL, planId TEXT NOT NULL REFERENCES plans(id), name TEXT NOT NULL,
    budget INTEGER NOT NULL CHECK (budget >= 0), priority TEXT NOT NULL CHECK (priority IN ('must','nice')),
    createdAt TEXT NOT NULL
  );
  CREATE TABLE transactions (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense','income','transfer','invest','redeem','adjust')),
    amount INTEGER NOT NULL CHECK (amount > 0 OR (type = 'adjust' AND amount <> 0)),
    day TEXT NOT NULL,
    accountId TEXT NOT NULL REFERENCES accounts(id), toAccountId TEXT REFERENCES accounts(id),
    categoryId TEXT REFERENCES categories(id), investmentId TEXT REFERENCES investments(id),
    planItemId TEXT REFERENCES planItems(id), note TEXT NOT NULL DEFAULT '', createdAt TEXT NOT NULL,
    CHECK (type <> 'transfer' OR (toAccountId IS NOT NULL AND toAccountId <> accountId)),
    CHECK (type NOT IN ('invest','redeem') OR investmentId IS NOT NULL)
  );
  CREATE INDEX transactions_day ON transactions(day);
  CREATE TABLE budgets (
    id TEXT PRIMARY KEY NOT NULL, categoryId TEXT NOT NULL REFERENCES categories(id),
    month TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount >= 0), UNIQUE (categoryId, month)
  );
  CREATE TABLE earmarks (
    id TEXT PRIMARY KEY NOT NULL, source TEXT NOT NULL CHECK (source IN ('account','investment')),
    sourceId TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL CHECK (amount > 0)
  );
  CREATE TABLE settings (id TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,
];

/** Columns of each table, in an order that satisfies foreign keys when inserting. */
export const COLUMNS: { [T in TableName]: (keyof Data[T][number])[] } = {
  accounts: ['id', 'name', 'type', 'openingBalance', 'closed', 'createdAt'],
  categories: ['id', 'name', 'kind', 'icon', 'essential', 'hidden'],
  investments: ['id', 'name', 'kind', 'openingInvested', 'value', 'valuedAt', 'closed', 'createdAt'],
  plans: ['id', 'name', 'budget', 'targetDay', 'done', 'createdAt'],
  planItems: ['id', 'planId', 'name', 'budget', 'priority', 'createdAt'],
  transactions: ['id', 'type', 'amount', 'day', 'accountId', 'toAccountId', 'categoryId', 'investmentId', 'planItemId', 'note', 'createdAt'],
  budgets: ['id', 'categoryId', 'month', 'amount'],
  earmarks: ['id', 'source', 'sourceId', 'amount'],
  settings: ['id', 'value'],
};
export const TABLES = Object.keys(COLUMNS) as TableName[];

const c = (id: string, name: string, icon: string, essential: 0 | 1, kind: 'expense' | 'income' = 'expense') =>
  ({ id: `cat-${id}`, name, icon, essential, kind, hidden: 0 as const });
export const DEFAULT_CATEGORIES: Data['categories'] = [
  c('groceries', 'Groceries', 'basket-outline', 1),
  c('food', 'Eating out', 'silverware-fork-knife', 0),
  c('home', 'Rent and home', 'home-outline', 1),
  c('bills', 'Bills and recharge', 'lightning-bolt-outline', 1),
  c('travel', 'Fuel and travel', 'bus', 1),
  c('health', 'Health', 'heart-pulse', 1),
  c('loan', 'Loan and EMI', 'bank-outline', 1),
  c('family', 'Family', 'account-group-outline', 1),
  c('education', 'Education', 'school-outline', 1),
  c('shopping', 'Shopping', 'shopping-outline', 0),
  c('fun', 'Entertainment', 'movie-open-outline', 0),
  c('gifts', 'Gifts and giving', 'gift-outline', 0),
  c('other', 'Other', 'dots-horizontal', 0),
  c('salary', 'Salary', 'briefcase-outline', 0, 'income'),
  c('freelance', 'Freelance', 'laptop', 0, 'income'),
  c('interest', 'Interest and dividends', 'percent-outline', 0, 'income'),
  c('received', 'Other income', 'cash-plus', 0, 'income'),
];
