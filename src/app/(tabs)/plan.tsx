import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { MonthPicker } from '@/components/MonthPicker';
import { PlanRow } from '@/components/PlanRow';
import { Button, Empty, Meter, Page, Row, Section, Segmented, T, TabHeader } from '@/components/ui';
import { accountBalances, budgetProgress, emergencyFund, investmentStats, planStats, treasury } from '@/lib/calc';
import { monthName, monthOf, today } from '@/lib/dates';
import { useData, useMoney } from '@/store';
import { useColors } from '@/theme';

type Tab = 'budget' | 'purchases' | 'emergency';

export default function PlanTab() {
  const { show } = useLocalSearchParams<{ show?: Tab }>();
  const [tab, setTab] = useState<Tab>(show ?? 'budget');
  useEffect(() => {
    if (!show) return;
    setTab(show);
    router.setParams({ show: undefined });
  }, [show]);
  return (
    <Page tab header={<TabHeader title="Plan" />}>
      <Segmented<Tab> value={tab} onChange={setTab} options={[['budget', 'Budget'], ['purchases', 'Purchases'], ['emergency', 'Emergency']]} />
      <View style={{ marginTop: 14 }}>
        {tab === 'budget' ? <Budget /> : tab === 'purchases' ? <Purchases /> : <Emergency />}
      </View>
    </Page>
  );
}

function Budget() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const now = today();
  const [month, setMonth] = useState(monthOf(now));
  const b = budgetProgress(data, month, now);
  const name = (id: string) => data.categories.find((x) => x.id === id);
  const edit = () => router.push({ pathname: '/budget', params: { month } });
  return (
    <>
      <MonthPicker month={month} onChange={setMonth} />
      {b.limit === 0 ? (
        <Section>
          <Empty title={`No budget for ${monthName(month)}`} text="Choose how much you want to spend on groceries, bills and so on. Limits repeat every month until you change them." action={{ label: 'Set a budget', onPress: edit }} />
        </Section>
      ) : (
        <>
          <View style={{ marginTop: 8 }}>
            <T v="title" color={b.spent > b.limit ? c.alert : undefined}>
              {b.spent > b.limit ? `${money(b.spent - b.limit)} over` : `${money(b.limit - b.spent)} left`}
            </T>
            <T color={c.soft}>{money(b.spent)} spent of {money(b.limit)}{b.perDay ? `. About ${money(Math.floor(b.perDay / 100) * 100)} a day for ${b.daysLeft} ${b.daysLeft === 1 ? 'day' : 'days'}.` : ''}</T>
            <Meter part={b.spent} whole={b.limit} height={10} />
          </View>
          <Section title="By category" action={{ label: 'Edit budget', onPress: edit }}>
            {b.rows.map((r, i) => {
              const over = r.spent > r.limit;
              return (
                <Row key={r.categoryId} icon={name(r.categoryId)?.icon} title={name(r.categoryId)?.name ?? ''} last={i === b.rows.length - 1 && !b.unbudgeted}
                  amount={over ? `${money(r.spent - r.limit)} over` : `${money(r.limit - r.spent)} left`} amountColor={over ? c.alert : undefined}
                  amountDetail={`${money(r.spent)} of ${money(r.limit)}`}>
                  <Meter part={r.spent} whole={r.limit} color={!over && r.spent > r.limit * 0.85 ? c.brass : undefined} />
                </Row>
              );
            })}
            {b.unbudgeted > 0 && <Row icon="tag-off-outline" title="Spent outside the budget" detail="Categories with no limit" amount={money(b.unbudgeted)} last />}
          </Section>
        </>
      )}
    </>
  );
}

function Purchases() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const now = today();
  const active = data.plans.filter((p) => !p.done);
  const done = data.plans.filter((p) => p.done);
  const add = () => router.push('/plan-form');
  if (!data.plans.length) {
    return (
      <Section>
        <Empty title="Plan before you buy" text="List what you need for a new phone, a home office or a wedding, give each item a budget, then tick things off as you buy them." action={{ label: 'Plan a purchase', onPress: add }} />
      </Section>
    );
  }
  const toBuy = active.reduce((n, p) => n + planStats(data, p, now).remaining, 0);
  const free = treasury(data, now).free;
  return (
    <>
      {toBuy > 0 && (
        <View style={{ marginTop: 8 }}>
          <T v="title">{money(toBuy)} still to buy</T>
          <T color={free >= toBuy ? c.soft : c.alert}>
            {free >= toBuy ? `You have ${money(free)} free to use, enough for all of it.` : `You have ${money(free)} free to use, ${money(toBuy - free)} short of all of it.`}
          </T>
        </View>
      )}
      <Section title="Planned" action={{ label: 'New plan', onPress: add }}>
        {active.map((p, i) => <PlanRow key={p.id} plan={p} data={data} last={i === active.length - 1} />)}
        {!active.length && <T color={c.soft}>Everything is finished. Start a new plan when you need one.</T>}
      </Section>
      {done.length > 0 && <Section title="Finished">{done.map((p, i) => <PlanRow key={p.id} plan={p} data={data} last={i === done.length - 1} />)}</Section>}
    </>
  );
}

function Emergency() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const e = emergencyFund(data, today());
  const balances = accountBalances(data);
  const edit = () => router.push('/emergency');
  if (e.need === 0 && e.funded === 0) {
    return (
      <Section>
        <Empty title="Be ready for a bad month" text="Keep enough aside to cover your essentials if your income stops. Choose how many months, then mark the money you will not touch." action={{ label: 'Set up your fund', onPress: edit }} />
      </Section>
    );
  }
  const short = e.target - e.funded;
  const sources = data.earmarks.map((m) => {
    const inv = data.investments.find((i) => i.id === m.sourceId);
    const held = inv ? investmentStats(inv, data.transactions).value : Math.max(0, balances.get(m.sourceId) ?? 0);
    return { ...m, name: inv?.name ?? data.accounts.find((a) => a.id === m.sourceId)?.name ?? '', counted: Math.min(held, m.amount) };
  });
  return (
    <>
      <View style={{ marginTop: 8 }}>
        <T v="title">{e.need ? `Covers ${Math.floor(e.covers * 10) / 10} of ${e.months} months` : `${money(e.funded)} set aside`}</T>
        <T color={c.soft}>
          {!e.need ? 'Enter what you need each month to see how far it goes.' : short > 0 ? `${money(e.funded)} set aside, ${money(short)} to go.` : `${money(e.funded)} set aside. Your fund is full.`}
        </T>
        <Meter part={e.funded} whole={e.target} height={10} color={c.leaf} />
      </View>
      <Section title="How it adds up" action={{ label: 'Edit fund', onPress: edit }}>
        <Row title="Essentials each month" amount={money(e.need)}
          detail={e.basis === 'history' ? 'Average of your recent months' : e.basis === 'budget' ? 'From your essential budgets' : e.basis === 'manual' ? 'The amount you entered' : 'Not set'} />
        <Row title={`Target for ${e.months} months`} amount={money(e.target)} last />
      </Section>
      <Section title="Where it is kept">
        {sources.map((x, i) => (
          <Row key={x.id} title={x.name} amount={money(x.counted)} last={i === sources.length - 1}
            detail={x.counted < x.amount ? `You set aside ${money(x.amount)}, but only this much is there` : undefined} />
        ))}
        {!sources.length && <Empty title="No money set aside yet" text="Mark part of an account or a deposit as your emergency fund." action={{ label: 'Choose where', onPress: edit }} />}
      </Section>
      {!data.categories.some((x) => x.essential) && <Button kind="plain" label="Choose essential categories" onPress={() => router.push('/categories')} />}
    </>
  );
}
