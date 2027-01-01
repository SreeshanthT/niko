import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Bar, Button, Chips, Field, goBack, Input, MoneyInput, Page } from '@/components/ui';
import { investmentStats } from '@/lib/calc';
import { INVESTMENT_KINDS } from '@/lib/labels';
import { parseMoney, toInput } from '@/lib/money';
import type { InvestmentKind } from '@/lib/types';
import { newId, nowIso, save, useData } from '@/store';

export default function InvestmentForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const data = useData();
  const old = data.investments.find((i) => i.id === id);
  const current = old ? investmentStats(old, data.transactions).value : 0;
  const [name, setName] = useState(old?.name ?? '');
  const [kind, setKind] = useState<InvestmentKind>(old?.kind ?? 'mutual_fund');
  const [put, setPut] = useState(old ? toInput(old.openingInvested) : '');
  const [worth, setWorth] = useState(old ? toInput(current) : '');
  const [tried, setTried] = useState(false);
  const opening = put.trim() === '' ? 0 : parseMoney(put);
  const value = worth.trim() === '' ? (old ? null : opening) : parseMoney(worth);
  const bad = (n: number | null) => (tried && n === null ? 'Enter an amount, like 50000.' : '');

  const submit = async () => {
    setTried(true);
    if (!name.trim() || opening === null || value === null) return;
    const now = nowIso();
    const revalued = !old || value !== current;
    const saved = await save({ put: 'investments', row: {
      id: old?.id ?? newId(), name: name.trim(), kind, openingInvested: opening, closed: old?.closed ?? 0, createdAt: old?.createdAt ?? now,
      value: revalued ? value : old.value, valuedAt: revalued ? now : old.valuedAt,
    } });
    if (saved) goBack();
  };
  return (
    <Page header={<Bar modal title={old ? 'Edit investment' : 'Add investment'} action={<Button label="Save" onPress={submit} />} />}>
      <Field label="Name" error={tried && !name.trim() ? 'Give it a name you will recognise.' : ''}>
        <Input value={name} onChangeText={setName} placeholder="Nifty index fund" maxLength={60} accessibilityLabel="Investment name" />
      </Field>
      {old && <Field label="Worth now" error={bad(value)} hint="Money you put in or take out later is added to this by itself."><MoneyInput value={worth} onChange={setWorth} label="Worth now" /></Field>}
      <Field label="Type">
        <Chips options={(Object.keys(INVESTMENT_KINDS) as InvestmentKind[]).map((k) => ({ id: k, label: INVESTMENT_KINDS[k].label, icon: INVESTMENT_KINDS[k].icon }))} value={kind} onChange={setKind} />
      </Field>
      <Field label="Already put in before NiKo" error={bad(opening)} hint={old ? undefined : 'This does not change any account balance. Leave it empty for a new investment.'}>
        <MoneyInput value={put} onChange={setPut} label="Already put in" />
      </Field>
      {!old && <Field label="Worth now" error={bad(value)} hint="Leave it empty to use the amount you put in."><MoneyInput value={worth} onChange={setWorth} label="Worth now" /></Field>}
    </Page>
  );
}
