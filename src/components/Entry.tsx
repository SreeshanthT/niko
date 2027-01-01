import { router } from 'expo-router';
import { ACCOUNT_TYPES, INVESTMENT_KINDS } from '@/lib/labels';
import { shortDay } from '@/lib/dates';
import type { Data, Transaction } from '@/lib/types';
import { useMoney } from '@/store';
import { useColors } from '@/theme';
import { Row } from './ui';

export const newestFirst = (a: Transaction, b: Transaction) =>
  a.day === b.day ? (a.createdAt < b.createdAt ? 1 : -1) : a.day < b.day ? 1 : -1;

/** Title and detail for an entry, also used by search. */
export function describe(t: Transaction, data: Data) {
  const account = data.accounts.find((a) => a.id === t.accountId);
  const to = data.accounts.find((a) => a.id === t.toAccountId);
  const category = data.categories.find((x) => x.id === t.categoryId);
  const investment = data.investments.find((i) => i.id === t.investmentId);
  const from = account?.name ?? '';
  switch (t.type) {
    case 'transfer': return { icon: 'swap-horizontal', title: t.note || `Moved to ${to?.name}`, detail: `${from} to ${to?.name}` };
    case 'invest': return { icon: INVESTMENT_KINDS[investment?.kind ?? 'other'].icon, title: t.note || investment?.name || 'Investment', detail: `Put in from ${from}` };
    case 'redeem': return { icon: INVESTMENT_KINDS[investment?.kind ?? 'other'].icon, title: t.note || investment?.name || 'Investment', detail: `Taken out to ${from}` };
    case 'adjust': return { icon: ACCOUNT_TYPES[account?.type ?? 'bank'].icon, title: t.note || 'Balance corrected', detail: from };
    default: {
      const name = category?.name ?? (t.type === 'income' ? 'Income' : 'No category');
      return { icon: category?.icon ?? 'tag-outline', title: t.note || name, detail: t.note ? `${name}, ${from}` : from };
    }
  }
}

/** `view` is the account whose side of a transfer is being shown. */
export function Entry({ t, data, last, showDay, view }: { t: Transaction; data: Data; last?: boolean; showDay?: boolean; view?: string }) {
  const c = useColors();
  const { money } = useMoney();
  const d = describe(t, data);
  const incoming = t.type === 'income' || (view ? t.type === 'redeem' || t.toAccountId === view : false);
  const neutral = !view && (t.type === 'transfer' || t.type === 'invest' || t.type === 'redeem');
  const amount = t.type === 'adjust' ? money(t.amount, { sign: true }) : neutral ? money(t.amount) : money(incoming ? t.amount : -t.amount, { sign: true });
  return (
    <Row icon={d.icon} title={d.title} detail={d.detail} amount={amount} amountDetail={showDay ? shortDay(t.day) : undefined}
      amountColor={incoming ? c.leaf : neutral ? c.soft : undefined} last={last}
      onPress={() => router.push({ pathname: '/entry', params: { id: t.id } })} />
  );
}
