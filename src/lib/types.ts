/** All amounts are integers in the currency's minor unit (paise for INR). */
export type Minor = number;
/** Calendar day in the user's own time zone, as YYYY-MM-DD. */
export type Day = string;
/** Calendar month as YYYY-MM. */
export type Month = string;

export type AccountType = 'bank' | 'cash' | 'wallet' | 'card';
export type Account = {
  id: string;
  name: string;
  type: AccountType;
  /** Balance when the account was added. Negative for money owed on a card. */
  openingBalance: Minor;
  closed: 0 | 1;
  createdAt: string;
};

export type CategoryKind = 'expense' | 'income';
export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  /** Counts toward the monthly need used to size the emergency fund. */
  essential: 0 | 1;
  hidden: 0 | 1;
};

/**
 * expense   account -> out
 * income    in -> account
 * transfer  account -> toAccount
 * invest    account -> investment
 * redeem    investment -> account
 * adjust    signed correction to an account; not income or spending
 */
export type TransactionType = 'expense' | 'income' | 'transfer' | 'invest' | 'redeem' | 'adjust';
export type Transaction = {
  id: string;
  type: TransactionType;
  amount: Minor;
  day: Day;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  investmentId: string | null;
  planItemId: string | null;
  note: string;
  createdAt: string;
};

/** A monthly limit that applies from `month` until a later row replaces it. */
export type Budget = { id: string; categoryId: string; month: Month; amount: Minor };

export type InvestmentKind =
  | 'mutual_fund' | 'stocks' | 'fixed_deposit' | 'recurring_deposit' | 'gold'
  | 'provident_fund' | 'pension' | 'chit_fund' | 'crypto' | 'other';
export type Investment = {
  id: string;
  name: string;
  kind: InvestmentKind;
  /** Amount put in before NiKo started tracking it. */
  openingInvested: Minor;
  /** Last value the user entered, and when. Later contributions are added on top. */
  value: Minor;
  valuedAt: string;
  closed: 0 | 1;
  createdAt: string;
};

/** Part of an account or investment set aside for emergencies. */
export type Earmark = { id: string; source: 'account' | 'investment'; sourceId: string; amount: Minor };

export type Plan = {
  id: string;
  name: string;
  /** Overall limit. Null means the sum of the item budgets. */
  budget: Minor | null;
  targetDay: Day | null;
  done: 0 | 1;
  createdAt: string;
};
export type PlanItem = {
  id: string;
  planId: string;
  name: string;
  budget: Minor;
  priority: 'must' | 'nice';
  createdAt: string;
};

export type Setting = { id: string; value: string };

export type Data = {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  investments: Investment[];
  earmarks: Earmark[];
  plans: Plan[];
  planItems: PlanItem[];
  settings: Setting[];
};
export type TableName = keyof Data;
export type Row<T extends TableName> = Data[T][number];
