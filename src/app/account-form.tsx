import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Bar, Button, Chips, Field, goBack, Input, MoneyInput, Page } from '@/components/ui';
import { accountBalances } from '@/lib/calc';
import { today } from '@/lib/dates';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { parseMoney, toInput } from '@/lib/money';
import type { AccountType } from '@/lib/types';
import type { Op } from '@/db/database';
import { newId, nowIso, save, useData } from '@/store';

export default function AccountForm() {
  const params = useLocalSearchParams<{ id?: string; type?: AccountType }>();
  const data = useData();
  const old = data.accounts.find((a) => a.id === params.id);
  const balance = old ? accountBalances(data).get(old.id)! : 0;
  const [type, setType] = useState<AccountType>(old?.type ?? params.type ?? 'bank');
  const [name, setName] = useState(old?.name ?? (params.type === 'cash' ? 'Cash in hand' : ''));
  const [amount, setAmount] = useState(old ? toInput(balance) : '');
  const [below, setBelow] = useState<'plus' | 'minus'>(old && balance < 0 ? 'minus' : old || type !== 'card' ? 'plus' : 'minus');
  const [tried, setTried] = useState(false);
  const minor = amount.trim() === '' ? 0 : parseMoney(amount);
  const card = type === 'card';
  const signed = minor === null ? null : below === 'minus' ? -minor : minor;
  const bad = { name: name.trim() ? '' : 'Give it a name you will recognise.', amount: minor === null ? 'Enter an amount, like 2500 or 2500.50.' : '' };

  const submit = async () => {
    setTried(true);
    if (bad.name || signed === null) return;
    const id = old?.id ?? newId();
    const ops: Op[] = [{ put: 'accounts', row: { id, name: name.trim(), type, closed: old?.closed ?? 0, openingBalance: old ? old.openingBalance : signed, createdAt: old?.createdAt ?? nowIso() } }];
    if (old && signed !== balance) {
      ops.push({ put: 'transactions', row: {
        id: newId(), type: 'adjust', amount: signed - balance, day: today(), accountId: id, toAccountId: null, categoryId: null,
        investmentId: null, planItemId: null, note: '', createdAt: nowIso(),
      } });
    }
    if (await save(...ops)) goBack();
  };
  const options = (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((id) => ({ id, label: ACCOUNT_TYPES[id].label, icon: ACCOUNT_TYPES[id].icon }));
  return (
    <Page header={<Bar modal title={old ? 'Edit account' : 'Add account'} action={<Button label="Save" onPress={submit} />} />}>
      <Field label="Type">
        <Chips options={options} value={type} onChange={(v) => { setType(v); if (!old) setBelow(v === 'card' ? 'minus' : 'plus'); if (v === 'cash' && !name) setName('Cash in hand'); }} />
      </Field>
      <Field label="Name" error={tried ? bad.name : ''} hint="A short name is enough. Do not enter account or card numbers.">
        <Input value={name} onChangeText={setName} placeholder={type === 'cash' ? 'Cash in hand' : card ? 'Travel card' : 'Savings account'} maxLength={40} accessibilityLabel="Account name" />
      </Field>
      <Field label={below === 'minus' ? (card ? 'You owe now' : 'Overdrawn by') : card ? 'In credit by' : 'Balance now'} error={tried ? bad.amount : ''}
        hint={old ? 'If this differs from what is really there, correct it here. NiKo records the difference without counting it as spending.' : undefined}>
        <MoneyInput value={amount} onChange={setAmount} label="Balance" />
      </Field>
      {type !== 'cash' && (
        <Button kind="plain" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => setBelow(below === 'minus' ? 'plus' : 'minus')}
          label={below === 'minus' ? (card ? 'The card is in credit' : 'The balance is positive') : card ? 'I owe money on this card' : 'The balance is below zero'} />
      )}
    </Page>
  );
}
