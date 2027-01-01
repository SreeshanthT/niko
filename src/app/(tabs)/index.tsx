import { router } from 'expo-router';
import { View } from 'react-native';
import { Chest } from '@/components/Chest';
import { Entry, newestFirst } from '@/components/Entry';
import { PlanRow } from '@/components/PlanRow';
import { Button, IconButton, Meter, Page, Row, Section, T, TabHeader } from '@/components/ui';
import { budgetProgress, monthSummary, treasury } from '@/lib/calc';
import { monthName, monthOf, today } from '@/lib/dates';
import { useData, useMoney } from '@/store';
import { chest, useColors } from '@/theme';

export default function Home() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const now = today();
  const month = monthOf(now);
  const header = (
    <TabHeader title="NiKo">
      <IconButton name="cog-outline" label="Settings" onPress={() => router.push('/settings')} />
    </TabHeader>
  );

  if (data.accounts.length === 0) {
    return (
      <Page tab header={header}>
        <View style={{ backgroundColor: chest.top, borderColor: chest.brass, borderWidth: 2, borderRadius: 14, padding: 22, gap: 8 }}>
          <T v="title" color={chest.text}>Start with what you have today</T>
          <T color={chest.softText}>Add each bank account with its current balance, and the cash in your wallet. Budgets, plans and your emergency fund build on these.</T>
          <Button label="Add a bank account" icon="bank-outline" style={{ marginTop: 14, backgroundColor: chest.cash }} labelColor={chest.onBrass}
            onPress={() => router.push({ pathname: '/account-form', params: { type: 'bank' } })} />
          <Button label="Add cash in hand" icon="cash" style={{ backgroundColor: chest.bank }} labelColor={chest.text}
            onPress={() => router.push({ pathname: '/account-form', params: { type: 'cash' } })} />
        </View>
        <T v="small" color={c.soft} style={{ marginTop: 16 }}>
          There is no sign-up and NiKo never asks for bank logins. Your entries are stored on this phone. Changing phones? Restore a backup from Settings.
        </T>
      </Page>
    );
  }

  const t = treasury(data, now);
  const s = monthSummary(data, month);
  const b = budgetProgress(data, month, now);
  const recent = [...data.transactions].sort(newestFirst).slice(0, 5);
  const plans = data.plans.filter((p) => !p.done).slice(0, 3);
  return (
    <Page tab header={header}>
      <Chest t={t} />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 16, gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T v="strong">Free to use</T>
          <T v="small" color={c.soft}>Bank and cash, without your emergency fund{t.owed ? ' or card dues' : ''}</T>
        </View>
        <T v="title" color={t.free < 0 ? c.alert : c.leaf}>{money(t.free)}</T>
      </View>

      <Section title={monthName(month)} action={{ label: b.limit ? 'Edit budget' : 'Set a budget', onPress: () => router.push('/budget') }}>
        {b.limit > 0 && (
          <View style={{ paddingVertical: 8 }}>
            <T>
              {b.spent > b.limit
                ? `You are ${money(b.spent - b.limit)} over your budget of ${money(b.limit)}`
                : `${money(b.limit - b.spent)} left of ${money(b.limit)}, about ${money(Math.floor(b.perDay! / 100) * 100)} a day`}
            </T>
            <Meter part={b.spent} whole={b.limit} height={10} />
          </View>
        )}
        <Row title="Received" amount={money(s.income)} amountColor={s.income ? c.leaf : undefined} />
        <Row title="Spent" amount={money(s.spent)} />
        <Row title="Invested" amount={money(s.invested)} last />
      </Section>

      {plans.length > 0 && (
        <Section title="Planned purchases" action={{ label: 'See all', onPress: () => router.navigate({ pathname: '/plan', params: { show: 'purchases' } }) }}>
          {plans.map((p, i) => <PlanRow key={p.id} plan={p} data={data} last={i === plans.length - 1} />)}
        </Section>
      )}

      <Section title="Latest entries" action={recent.length ? { label: 'See all', onPress: () => router.navigate('/activity') } : undefined}>
        {recent.map((x, i) => <Entry key={x.id} t={x} data={data} showDay last={i === recent.length - 1} />)}
        {!recent.length && <T color={c.soft} style={{ paddingVertical: 8 }}>Nothing yet. Tap the plus button when you next spend or receive money.</T>}
      </Section>
    </Page>
  );
}
