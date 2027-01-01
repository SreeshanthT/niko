import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/DateField';
import { Bar, Button, Chips, Empty, Field, goBack, Input, MoneyInput, Page, Segmented, T } from '@/components/ui';
import { accountBalances, investmentStats } from '@/lib/calc';
import { monthOf, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { ACCOUNT_TYPES, INVESTMENT_KINDS } from '@/lib/labels';
import { parseMoney, toInput } from '@/lib/money';
import type { Transaction, TransactionType } from '@/lib/types';
import { newId, nowIso, save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

type Tab = 'expense' | 'income' | 'transfer' | 'invest';
type Params = { id?: string; type?: TransactionType; itemId?: string; investmentId?: string; accountId?: string };

export default function EntryForm() {
  const params = useLocalSearchParams<Params>();
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const old = data.transactions.find((t) => t.id === params.id);
  const item = data.planItems.find((i) => i.id === (old?.planItemId ?? params.itemId));

  const [type, setType] = useState<TransactionType>(old?.type ?? params.type ?? 'expense');
  const [amount, setAmount] = useState(old ? toInput(old.amount) : item?.budget ? toInput(item.budget) : '');
  const accounts = data.accounts.filter((a) => !a.closed || a.id === old?.accountId || a.id === old?.toAccountId);
  // Start from the account used last, which is right most of the time.
  const lastUsed = data.transactions.reduce<Transaction | undefined>((m, t) => (!m || t.createdAt > m.createdAt ? t : m), undefined)?.accountId;
  const first = [old?.accountId, params.accountId, lastUsed, accounts[0]?.id].find((id) => accounts.some((a) => a.id === id)) ?? null;
  const [accountId, setAccount] = useState<string | null>(first);
  const [toId, setTo] = useState<string | null>(old?.toAccountId ?? null);
  const [categoryId, setCategory] = useState<string | null>(old?.categoryId ?? (item ? 'cat-shopping' : null));
  const investments = data.investments.filter((i) => !i.closed || i.id === old?.investmentId);
  const [investmentId, setInvestment] = useState<string | null>(old?.investmentId ?? params.investmentId ?? (investments.length === 1 ? investments[0].id : null));
  const [day, setDay] = useState(old?.day ?? today());
  const [note, setNote] = useState(old?.note ?? item?.name ?? '');
  const [tried, setTried] = useState(false);

  const minor = parseMoney(amount);
  const investing = type === 'invest' || type === 'redeem';
  const tab: Tab = investing ? 'invest' : (type as Tab);
  const kind = type === 'income' ? 'income' : 'expense';
  const categories = data.categories.filter((x) => x.kind === kind && (!x.hidden || x.id === old?.categoryId));
  const errors = {
    amount: !minor ? 'Enter an amount, like 250 or 99.50.' : '',
    account: !accountId ? 'Choose an account.' : '',
    to: type === 'transfer' && (!toId || toId === accountId) ? 'Choose where the money goes.' : '',
    category: (type === 'expense' || type === 'income') && !categories.some((x) => x.id === categoryId) ? 'Choose a category.' : '',
    investment: investing && !investmentId ? 'Choose an investment.' : '',
  };
  const ok = Object.values(errors).every((e) => !e);

  // A gentle warning only: real accounts can lag behind, so saving is still allowed.
  let warning = '';
  if (minor && accountId && ['expense', 'transfer', 'invest'].includes(type)) {
    const account = accounts.find((a) => a.id === accountId);
    const before = accountBalances({ ...data, transactions: data.transactions.filter((t) => t.id !== old?.id) }).get(accountId) ?? 0;
    if (account && account.type !== 'card' && before - minor < 0) warning = `${account.name} has ${money(before)}. This takes it below zero.`;
  }
  if (minor && type === 'redeem' && investmentId) {
    const inv = investments.find((i) => i.id === investmentId);
    const held = inv ? investmentStats(inv, data.transactions.filter((t) => t.id !== old?.id)).value : 0;
    if (inv && minor > held) warning = `${inv.name} is valued at ${money(held)}. Update its value if it has grown.`;
  }

  const submit = async () => {
    setTried(true);
    if (!ok) return;
    const row: Transaction = {
      id: old?.id ?? newId(), type, amount: old?.type === 'adjust' && old.amount < 0 ? -minor! : minor!, day, accountId: accountId!,
      toAccountId: type === 'transfer' ? toId : null,
      categoryId: type === 'expense' || type === 'income' ? categoryId : null,
      investmentId: investing ? investmentId : null,
      planItemId: type === 'expense' ? (item?.id ?? null) : null,
      note: note.trim(), createdAt: old?.createdAt ?? nowIso(),
    };
    if (await save({ put: 'transactions', row })) goBack();
  };
  const remove = async () => {
    const back = item ? ` "${item.name}" goes back to your list of things to buy.` : '';
    if (!(await confirm('Delete this entry?', `The account balance will change to match.${back}`, 'Delete'))) return;
    if (await save({ remove: 'transactions', id: old!.id })) goBack();
  };

  const title = old ? 'Edit entry' : item ? `Buy ${item.name}` : 'Add entry';
  if (!accounts.length) {
    return (
      <Page header={<Bar modal title={title} />}>
        <Empty title="Add an account first" text="Every entry belongs to a bank account, wallet, card or cash in hand." action={{ label: 'Add account', onPress: () => router.replace('/account-form') }} />
      </Page>
    );
  }
  const options = accounts.map((a) => ({ id: a.id, label: a.name, icon: ACCOUNT_TYPES[a.type].icon }));
  const accountLabel = { expense: 'Paid from', income: 'Received in', transfer: 'From', invest: 'Paid from', redeem: 'Received in', adjust: 'Account' }[type];
  return (
    <Page header={<Bar modal title={title} action={<Button label="Save" onPress={submit} />} />}>
      {type !== 'adjust' && !item && (
        <Segmented<Tab> value={tab} onChange={(v) => { setType(v); setCategory(null); }}
          options={[['expense', 'Spent'], ['income', 'Received'], ['transfer', 'Moved'], ['invest', 'Invested']]} />
      )}
      <Field label={old?.type === 'adjust' && old.amount < 0 ? 'Amount taken off' : 'Amount'} error={tried ? errors.amount : ''}>
        <MoneyInput big value={amount} onChange={setAmount} label="Amount" autoFocus={!old && !item} />
      </Field>
      {!!warning && <T v="small" color={c.alert} style={{ marginTop: 6 }}>{warning}</T>}

      {investing && (
        <>
          <View style={{ marginTop: 22 }}>
            <Segmented<'invest' | 'redeem'> value={type as 'invest' | 'redeem'} onChange={setType} options={[['invest', 'Put money in'], ['redeem', 'Took money out']]} />
          </View>
          <Field label="Investment" error={tried ? errors.investment : ''}>
            {investments.length
              ? <Chips options={investments.map((i) => ({ id: i.id, label: i.name, icon: INVESTMENT_KINDS[i.kind].icon }))} value={investmentId} onChange={setInvestment} />
              : <Empty title="No investments yet" text="Add the fund, deposit or gold first, then record the money you put in." action={{ label: 'Add investment', onPress: () => router.push('/investment-form') }} />}
          </Field>
        </>
      )}
      {(type === 'expense' || type === 'income') && (
        <Field label="Category" error={tried ? errors.category : ''}>
          <Chips options={categories.map((x) => ({ id: x.id, label: x.name, icon: x.icon }))} value={categoryId} onChange={setCategory} />
        </Field>
      )}
      <Field label={accountLabel} error={tried ? errors.account : ''}>
        <Chips options={type === 'adjust' ? options.filter((o) => o.id === accountId) : options} value={accountId} onChange={setAccount} />
      </Field>
      {type === 'transfer' && (
        <Field label="To" error={tried ? errors.to : ''}
          hint={accounts.length < 2 ? 'Add a second account to move money between them.' : 'Paying a credit card bill? Choose the card here.'}>
          <Chips options={options.filter((o) => o.id !== accountId)} value={toId} onChange={setTo} />
        </Field>
      )}
      <Field label="Date"><DateField value={day} onChange={setDay} max={monthOf(day) > monthOf(today()) ? undefined : today()} /></Field>
      <Field label="Note"><Input value={note} onChangeText={setNote} placeholder="Optional" maxLength={120} accessibilityLabel="Note" returnKeyType="done" /></Field>
      {old && <Button kind="danger" icon="trash-can-outline" label="Delete entry" onPress={remove} style={{ marginTop: 28 }} />}
    </Page>
  );
}
