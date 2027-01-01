import { useMemo, useState } from 'react';
import { FlatList, Keyboard, View } from 'react-native';
import { describe, Entry, newestFirst } from '@/components/Entry';
import { MonthPicker } from '@/components/MonthPicker';
import { Empty, IconButton, Input, T, TabHeader } from '@/components/ui';
import { monthSummary } from '@/lib/calc';
import { dayLabel, monthName, monthOf, today } from '@/lib/dates';
import type { Transaction } from '@/lib/types';
import { useData, useMoney } from '@/store';
import { page, useColors } from '@/theme';

type Line = { key: string; day?: string; spent?: number; t?: Transaction; last?: boolean };

export default function Activity() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const [month, setMonth] = useState(monthOf(today()));
  const [query, setQuery] = useState<string | null>(null);
  const searching = !!query?.trim();

  const lines = useMemo(() => {
    const words = (query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match = (t: Transaction) => {
      if (!words.length) return monthOf(t.day) === month;
      const d = describe(t, data);
      const text = `${d.title} ${d.detail} ${t.amount / 100}`.toLowerCase();
      return words.every((w) => text.includes(w));
    };
    const out: Line[] = [];
    let head: Line | undefined;
    for (const t of data.transactions.filter(match).sort(newestFirst)) {
      if (head?.day !== t.day) {
        if (out.length) out[out.length - 1].last = true;
        out.push((head = { key: t.day, day: t.day, spent: 0 }));
      }
      if (t.type === 'expense') head!.spent! += t.amount;
      out.push({ key: t.id, t });
    }
    if (out.length) out[out.length - 1].last = true;
    return out;
  }, [data, month, query]);
  const s = monthSummary(data, month);

  return (
    <View style={{ flex: 1, backgroundColor: c.ground }}>
      <TabHeader title="Activity">
        <IconButton name={query === null ? 'magnify' : 'close'} label={query === null ? 'Search entries' : 'Close search'} onPress={() => setQuery(query === null ? '' : null)} />
      </TabHeader>
      <FlatList data={lines} keyExtractor={(l) => l.key} keyboardShouldPersistTaps="handled" onScrollBeginDrag={Keyboard.dismiss}
        contentContainerStyle={{ paddingHorizontal: page.margin, paddingBottom: 32, width: '100%', maxWidth: page.maxWidth, alignSelf: 'center' }}
        ListHeaderComponent={
          <View>
            {query !== null && <Input autoFocus value={query} onChangeText={setQuery} placeholder="Note, category, account or amount" accessibilityLabel="Search all entries" autoCorrect={false} />}
            {!searching && (
              <>
                <MonthPicker month={month} onChange={setMonth} />
                <T color={c.soft} style={{ textAlign: 'center' }}>{money(s.income)} in, {money(s.spent)} spent</T>
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={{ marginTop: 20 }}>
            {searching
              ? <Empty title="No matches" text="Search looks through every month. Try a shorter word or an exact amount." />
              : <Empty title={`No entries in ${monthName(month)}`} text="Tap the plus button to add what you spent or received." />}
          </View>
        }
        renderItem={({ item }) => item.t
          ? <Entry t={item.t} data={data} last={item.last} />
          : (
            <View style={{ flexDirection: 'row', marginTop: 22, marginBottom: 2 }}>
              <T v="strong" style={{ flex: 1 }}>{dayLabel(item.day!)}</T>
              {!!item.spent && <T v="small" color={c.soft}>{money(item.spent)} spent</T>}
            </View>
          )} />
    </View>
  );
}
