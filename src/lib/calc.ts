import { addMonths, daysInMonth, monthOf, monthsBetween, toDay } from './dates';
import type { Data, Day, Investment, Minor, Month, Plan, Transaction } from './types';

/** Current balance of every account, including closed ones. */
export function accountBalances(data: Data): Map<string, Minor> {
  const out = new Map(data.accounts.map((a) => [a.id, a.openingBalance]));
  const add = (id: string | null, n: Minor) => {
    if (id && out.has(id)) out.set(id, out.get(id)! + n);
  };
  for (const t of data.transactions) {
    switch (t.type) {
      case 'income': case 'redeem': case 'adjust': add(t.accountId, t.amount); break;
      case 'expense': case 'invest': add(t.accountId, -t.amount); break;
      case 'transfer': add(t.accountId, -t.amount); add(t.toAccountId, t.amount); break;
    }
  }
  return out;
}

export type InvestmentStats = { value: Minor; invested: Minor; withdrawn: Minor; gain: Minor; gainPercent: number | null };
/**
 * Value is the last value entered plus money moved since then, so an old
 * valuation stays useful between updates. Gain counts money already taken out.
 */
export function investmentStats(inv: Investment, transactions: Transaction[]): InvestmentStats {
  let { value } = inv;
  const valuedDay = toDay(new Date(inv.valuedAt));
  let invested = inv.openingInvested;
  let withdrawn = 0;
  for (const t of transactions) {
    if (t.investmentId !== inv.id) continue;
    // Money dated before the valuation is already part of it.
    const since = t.day > valuedDay || (t.day === valuedDay && t.createdAt > inv.valuedAt);
    if (t.type === 'invest') {
      invested += t.amount;
      if (since) value += t.amount;
    } else if (t.type === 'redeem') {
      withdrawn += t.amount;
      if (since) value -= t.amount;
    }
  }
  value = Math.max(0, value);
  const gain = value + withdrawn - invested;
  return { value, invested, withdrawn, gain, gainPercent: invested > 0 ? (gain / invested) * 100 : null };
}

/** Limit in force for each category in a month. A zero row ends the budget. */
export function budgetsFor(data: Data, month: Month): Map<string, Minor> {
  const latest = new Map<string, { month: Month; amount: Minor }>();
  for (const b of data.budgets) {
    if (b.month > month) continue;
    const seen = latest.get(b.categoryId);
    if (!seen || b.month > seen.month) latest.set(b.categoryId, b);
  }
  const out = new Map<string, Minor>();
  latest.forEach((b, id) => b.amount > 0 && out.set(id, b.amount));
  return out;
}

export type MonthSummary = { income: Minor; spent: Minor; invested: Minor; byCategory: Map<string, Minor> };
export function monthSummary(data: Data, month: Month): MonthSummary {
  const s: MonthSummary = { income: 0, spent: 0, invested: 0, byCategory: new Map() };
  for (const t of data.transactions) {
    if (monthOf(t.day) !== month) continue;
    if (t.type === 'income') s.income += t.amount;
    else if (t.type === 'invest') s.invested += t.amount;
    else if (t.type === 'redeem') s.invested -= t.amount;
    else if (t.type === 'expense') {
      s.spent += t.amount;
      const key = t.categoryId ?? '';
      s.byCategory.set(key, (s.byCategory.get(key) ?? 0) + t.amount);
    }
  }
  return s;
}

export type BudgetProgress = {
  rows: { categoryId: string; limit: Minor; spent: Minor }[];
  limit: Minor;
  spent: Minor;
  /** Spending in categories that have no limit. */
  unbudgeted: Minor;
  daysLeft: number;
  /** What can be spent per remaining day, today included. Null outside the current month. */
  perDay: Minor | null;
};
export function budgetProgress(data: Data, month: Month, now: Day): BudgetProgress {
  const limits = budgetsFor(data, month);
  const { byCategory, spent: total } = monthSummary(data, month);
  const rows = [...limits].map(([categoryId, limit]) => ({ categoryId, limit, spent: byCategory.get(categoryId) ?? 0 }));
  rows.sort((a, b) => b.spent / b.limit - a.spent / a.limit);
  const limit = rows.reduce((n, r) => n + r.limit, 0);
  const spent = rows.reduce((n, r) => n + r.spent, 0);
  const current = month === monthOf(now);
  const daysLeft = current ? daysInMonth(month) - Number(now.slice(8)) + 1 : 0;
  return {
    rows, limit, spent, unbudgeted: total - spent, daysLeft,
    perDay: current && limit > 0 ? Math.max(0, Math.floor((limit - spent) / daysLeft)) : null,
  };
}

export const setting = (data: Data, id: string): string | undefined => data.settings.find((s) => s.id === id)?.value;

/**
 * Average essential spending over the last three finished months that have any
 * entries. Falls back to this month's essential budgets for a new user.
 */
export function essentialNeed(data: Data, now: Day): { amount: Minor; basis: 'history' | 'budget' | 'none' } {
  const essential = new Set(data.categories.filter((c) => c.essential).map((c) => c.id));
  const totals: Minor[] = [];
  for (let i = 1; i <= 3; i++) {
    const s = monthSummary(data, addMonths(monthOf(now), -i));
    if (s.spent === 0) continue;
    let n = 0;
    s.byCategory.forEach((v, id) => { if (essential.has(id)) n += v; });
    totals.push(n);
  }
  const sum = totals.reduce((a, b) => a + b, 0);
  if (sum > 0) return { amount: Math.round(sum / totals.length), basis: 'history' };
  let budget = 0;
  budgetsFor(data, monthOf(now)).forEach((v, id) => { if (essential.has(id)) budget += v; });
  return budget > 0 ? { amount: budget, basis: 'budget' } : { amount: 0, basis: 'none' };
}

export type EmergencyFund = {
  months: number; need: Minor; basis: 'manual' | 'history' | 'budget' | 'none';
  target: Minor; funded: Minor; fromAccounts: Minor; fromInvestments: Minor;
  /** How many months the money set aside would last. */
  covers: number;
};
export function emergencyFund(data: Data, now: Day): EmergencyFund {
  const months = Number(setting(data, 'emergencyMonths') ?? 6);
  const manual = Number(setting(data, 'emergencyNeed') ?? 0);
  const auto = essentialNeed(data, now);
  const need = manual > 0 ? manual : auto.amount;
  const balances = accountBalances(data);
  let fromAccounts = 0;
  let fromInvestments = 0;
  for (const e of data.earmarks) {
    // An earmark can never count for more than what is really there.
    if (e.source === 'account') fromAccounts += Math.min(e.amount, Math.max(0, balances.get(e.sourceId) ?? 0));
    else {
      const inv = data.investments.find((i) => i.id === e.sourceId);
      if (inv) fromInvestments += Math.min(e.amount, investmentStats(inv, data.transactions).value);
    }
  }
  const funded = fromAccounts + fromInvestments;
  return {
    months, need, basis: manual > 0 ? 'manual' : auto.basis, target: need * months,
    funded, fromAccounts, fromInvestments, covers: need > 0 ? funded / need : 0,
  };
}

export type Treasury = {
  net: Minor; owned: Minor; owed: Minor;
  /** The four add up to `owned`, with the emergency fund taken out of the others. */
  bank: Minor; cash: Minor; emergency: Minor; invested: Minor;
  /** Bank, wallet and cash money left after card dues and the emergency fund. */
  free: Minor;
};
export function treasury(data: Data, now: Day): Treasury {
  const balances = accountBalances(data);
  const setAside = new Map<string, Minor>();
  data.earmarks.forEach((e) => setAside.set(e.sourceId, (setAside.get(e.sourceId) ?? 0) + e.amount));
  const t: Treasury = { net: 0, owned: 0, owed: 0, bank: 0, cash: 0, emergency: 0, invested: 0, free: 0 };
  const place = (id: string, held: Minor, into: 'bank' | 'cash' | 'invested') => {
    const kept = Math.min(held, setAside.get(id) ?? 0);
    t.emergency += kept;
    t[into] += held - kept;
    t.owned += held;
  };
  for (const a of data.accounts) {
    const b = balances.get(a.id)!;
    if (b < 0) t.owed -= b;
    else place(a.id, b, a.type === 'cash' ? 'cash' : 'bank');
  }
  for (const i of data.investments) if (!i.closed) place(i.id, investmentStats(i, data.transactions).value, 'invested');
  t.net = t.owned - t.owed;
  t.free = t.bank + t.cash - t.owed;
  return t;
}

export type PlanStats = {
  budget: Minor; planned: Minor; spent: Minor;
  /** Budget of the items not bought yet. */
  remaining: Minor;
  bought: number; count: number;
  /** Likely final cost: money spent plus what is still to buy. */
  forecast: Minor;
  /** Saving needed per month to buy the rest by the target date. */
  perMonth: Minor | null;
  spentByItem: Map<string, Minor>;
};
export function planStats(data: Data, plan: Plan, now: Day): PlanStats {
  const items = data.planItems.filter((i) => i.planId === plan.id);
  const ids = new Set(items.map((i) => i.id));
  const spentByItem = new Map<string, Minor>();
  for (const t of data.transactions) {
    if (t.type === 'expense' && t.planItemId && ids.has(t.planItemId)) {
      spentByItem.set(t.planItemId, (spentByItem.get(t.planItemId) ?? 0) + t.amount);
    }
  }
  const planned = items.reduce((n, i) => n + i.budget, 0);
  const spent = [...spentByItem.values()].reduce((a, b) => a + b, 0);
  const remaining = items.filter((i) => !spentByItem.has(i.id)).reduce((n, i) => n + i.budget, 0);
  const months = plan.targetDay ? Math.max(1, monthsBetween(monthOf(now), monthOf(plan.targetDay))) : null;
  return {
    budget: plan.budget ?? planned, planned, spent, remaining, bought: spentByItem.size, count: items.length,
    forecast: spent + remaining, perMonth: months && remaining > 0 ? Math.ceil(remaining / months) : null, spentByItem,
  };
}
