import { useState } from 'react';
import { View } from 'react-native';
import { Bar, Button, Chips, Field, goBack, MoneyInput, Page, Section, Segmented, T } from '@/components/ui';
import { accountBalances, emergencyFund, essentialNeed, investmentStats, setting } from '@/lib/calc';
import { today } from '@/lib/dates';
import { parseMoney, toInput } from '@/lib/money';
import type { Op } from '@/db/database';
import { newId, save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

export default function EmergencyForm() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const now = today();
  const fund = emergencyFund(data, now);
  const auto = essentialNeed(data, now);
  const [months, setMonths] = useState(String(fund.months));
  const [mode, setMode] = useState<'auto' | 'manual'>(fund.basis === 'manual' || auto.basis === 'none' ? 'manual' : 'auto');
  const [need, setNeed] = useState(fund.basis === 'manual' ? toInput(fund.need) : '');
  const [marks, setMarks] = useState<Record<string, string>>(() => Object.fromEntries(data.earmarks.map((e) => [e.sourceId, toInput(e.amount)])));
  const [tried, setTried] = useState(false);

  const balances = accountBalances(data);
  const sources = [
    ...data.accounts.filter((a) => !a.closed && a.type !== 'card').map((a) => ({ id: a.id, name: a.name, source: 'account' as const, held: Math.max(0, balances.get(a.id)!) })),
    ...data.investments.filter((i) => !i.closed).map((i) => ({ id: i.id, name: i.name, source: 'investment' as const, held: investmentStats(i, data.transactions).value })),
  ];
  const read = (id: string) => (marks[id]?.trim() ? parseMoney(marks[id]) : 0);
  const problem = (x: (typeof sources)[number]) => {
    const n = read(x.id);
    return n === null ? 'Enter a number' : n > x.held ? 'More than is there' : '';
  };
  const monthly = mode === 'auto' ? auto.amount : parseMoney(need);
  const needBad = mode === 'manual' && !monthly;
  const target = (monthly ?? 0) * Number(months);
  const total = sources.reduce((n, x) => n + Math.min(read(x.id) ?? 0, x.held), 0);

  const submit = async () => {
    setTried(true);
    if (needBad || sources.some(problem)) return;
    const ops: Op[] = [
      { put: 'settings', row: { id: 'emergencyMonths', value: months } },
      { put: 'settings', row: { id: 'emergencyNeed', value: String(mode === 'manual' ? monthly : 0) } },
    ];
    for (const x of sources) {
      const old = data.earmarks.find((e) => e.sourceId === x.id);
      const amount = read(x.id)!;
      if (amount > 0) ops.push({ put: 'earmarks', row: { id: old?.id ?? newId(), source: x.source, sourceId: x.id, amount } });
      else if (old) ops.push({ remove: 'earmarks', id: old.id });
    }
    if (await save(...ops)) goBack();
  };
  const option = setting(data, 'emergencyMonths');
  const choices = [...new Set(['3', '6', '9', '12', ...(option ? [option] : [])])].map((m) => ({ id: m, label: `${m} months` }));
  return (
    <Page header={<Bar modal title="Emergency fund" action={<Button label="Save" onPress={submit} />} />}>
      <Field label="How long should it last?"><Chips options={choices} value={months} onChange={setMonths} /></Field>
      <Field label="What you need each month" error={tried && needBad ? 'Enter what your essentials cost in a month.' : ''}
        hint={mode === 'manual' ? 'Rent, food, bills, EMIs and anything else you cannot skip.'
          : auto.basis === 'history' ? 'The average you spent on essential categories in recent months. It updates by itself.' : 'The total of your essential budgets. It switches to real spending after your first full month.'}>
        {auto.basis !== 'none' && (
          <View style={{ marginBottom: 10 }}>
            <Segmented<'auto' | 'manual'> value={mode} onChange={setMode} options={[['auto', auto.basis === 'history' ? 'From my spending' : 'From my budget'], ['manual', 'My own amount']]} />
          </View>
        )}
        {mode === 'auto' ? <T v="title">{money(auto.amount)}</T> : <MoneyInput value={need} onChange={setNeed} label="Monthly need" />}
      </Field>
      <Section title="Money you will not touch">
        <T color={c.soft}>Mark how much of each place is for emergencies. Nothing moves; NiKo just stops counting it as free to use.</T>
        <View style={{ gap: 14, marginTop: 14 }}>
          {sources.map((x) => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T>{x.name}</T>
                <T v="small" color={tried && problem(x) ? c.alert : c.soft}>{(tried && problem(x)) || `${money(x.held)} there`}</T>
              </View>
              <View style={{ width: 160 }}><MoneyInput value={marks[x.id] ?? ''} onChange={(v) => setMarks({ ...marks, [x.id]: v })} label={`Set aside in ${x.name}`} /></View>
            </View>
          ))}
          {!sources.length && <T>Add an account first, then come back to set money aside.</T>}
        </View>
        {target > 0 && <T v="strong" style={{ marginTop: 18 }}>{money(total)} of {money(target)} set aside</T>}
      </Section>
    </Page>
  );
}
