import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Bar, Button, goBack, Icon, MoneyInput, Page, T } from '@/components/ui';
import { budgetsFor, monthSummary } from '@/lib/calc';
import { addMonths, monthName, monthOf, today } from '@/lib/dates';
import { parseMoney, toInput } from '@/lib/money';
import type { Op } from '@/db/database';
import { newId, save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

export default function BudgetForm() {
  const params = useLocalSearchParams<{ month?: string }>();
  const month = params.month ?? monthOf(today());
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const current = budgetsFor(data, month);
  const lastMonth = monthSummary(data, addMonths(month, -1)).byCategory;
  const categories = data.categories.filter((x) => x.kind === 'expense' && (!x.hidden || current.has(x.id)));
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries([...current].map(([id, n]) => [id, toInput(n)])));
  const [tried, setTried] = useState(false);
  const read = (id: string) => (text[id]?.trim() ? parseMoney(text[id]) : 0);
  const total = categories.reduce((n, x) => n + (read(x.id) ?? 0), 0);

  const submit = async () => {
    setTried(true);
    if (categories.some((x) => read(x.id) === null)) return;
    const ops: Op[] = [];
    for (const x of categories) {
      const amount = read(x.id)!;
      if (amount === (current.get(x.id) ?? 0)) continue;
      const row = data.budgets.find((b) => b.categoryId === x.id && b.month === month);
      ops.push({ put: 'budgets', row: { id: row?.id ?? newId(), categoryId: x.id, month, amount } });
    }
    if (!ops.length || (await save(...ops))) goBack();
  };
  return (
    <Page header={<Bar modal title={`Budget from ${monthName(month)}`} action={<Button label="Save" onPress={submit} />} />}>
      <T v="title">{money(total)} a month</T>
      <T color={c.soft}>These limits repeat every month until you change them. Leave a category empty for no limit.</T>
      <View style={{ marginTop: 16, gap: 14 }}>
        {categories.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={x.icon} color={c.soft} />
            <View style={{ flex: 1 }}>
              <T>{x.name}</T>
              {tried && read(x.id) === null ? <T v="small" color={c.alert}>Enter a number</T>
                : lastMonth.has(x.id) && <T v="small" color={c.soft}>{money(lastMonth.get(x.id)!)} last month</T>}
            </View>
            <View style={{ width: 148 }}><MoneyInput value={text[x.id] ?? ''} onChange={(v) => setText({ ...text, [x.id]: v })} label={`${x.name} limit`} placeholder="No limit" /></View>
          </View>
        ))}
      </View>
    </Page>
  );
}
