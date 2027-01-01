import { router } from 'expo-router';
import { View } from 'react-native';
import { Empty, Page, Row, Section, T, TabHeader } from '@/components/ui';
import { accountBalances, investmentStats, treasury } from '@/lib/calc';
import { today } from '@/lib/dates';
import { ACCOUNT_TYPES, INVESTMENT_KINDS } from '@/lib/labels';
import { percent } from '@/lib/money';
import type { AccountType } from '@/lib/types';
import { useData, useMoney } from '@/store';
import { useColors } from '@/theme';

export default function Wealth() {
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const balances = accountBalances(data);
  const t = treasury(data, today());
  const open = data.accounts.filter((a) => !a.closed);
  const groups = (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((type) => ({ type, list: open.filter((a) => a.type === type) })).filter((g) => g.list.length);
  const investments = data.investments.filter((i) => !i.closed).map((i) => ({ i, s: investmentStats(i, data.transactions) })).sort((a, b) => b.s.value - a.s.value);
  const value = investments.reduce((n, x) => n + x.s.value, 0);
  const gain = investments.reduce((n, x) => n + x.s.gain, 0);
  const put = investments.reduce((n, x) => n + x.s.invested, 0);
  const closed = [...data.accounts.filter((a) => a.closed).map((a) => ({ id: a.id, name: a.name, path: '/account/[id]' as const })),
    ...data.investments.filter((i) => i.closed).map((i) => ({ id: i.id, name: i.name, path: '/investment/[id]' as const }))];
  return (
    <Page tab header={<TabHeader title="Wealth" />}>
      <T v="title">{money(t.net)}</T>
      <T color={c.soft}>{t.owed ? `${money(t.owned)} owned, ${money(t.owed)} owed` : 'Everything you own'}</T>

      <Section title="Accounts" action={{ label: 'Add account', onPress: () => router.push('/account-form') }}>
        {groups.map((g) => (
          <View key={g.type} style={{ marginBottom: 6 }}>
            {g.list.map((a, i) => {
              const b = balances.get(a.id)!;
              return (
                <Row key={a.id} icon={ACCOUNT_TYPES[a.type].icon} title={a.name} detail={ACCOUNT_TYPES[a.type].label} amount={money(b)}
                  amountColor={b < 0 ? c.alert : undefined} last={i === g.list.length - 1 && g === groups[groups.length - 1]}
                  onPress={() => router.push({ pathname: '/account/[id]', params: { id: a.id } })} />
              );
            })}
          </View>
        ))}
        {!open.length && <Empty title="No accounts yet" text="Add your bank accounts, wallets, credit cards and the cash you carry." />}
      </Section>

      <Section title="Investments" action={{ label: 'Add investment', onPress: () => router.push('/investment-form') }}>
        {investments.length > 0 && (
          <T color={c.soft} style={{ marginBottom: 4 }}>
            {money(value)} now, <T color={gain < 0 ? c.alert : c.leaf}>{money(gain, { sign: true })}</T> on {money(put)} put in
          </T>
        )}
        {investments.map(({ i, s }, n) => (
          <Row key={i.id} icon={INVESTMENT_KINDS[i.kind].icon} title={i.name} detail={INVESTMENT_KINDS[i.kind].label} amount={money(s.value)}
            amountDetail={s.gainPercent === null ? undefined : percent(s.gainPercent)} last={n === investments.length - 1}
            onPress={() => router.push({ pathname: '/investment/[id]', params: { id: i.id } })} />
        ))}
        {!investments.length && <Empty title="No investments yet" text="Track mutual funds, deposits, gold, EPF, chit funds and more. Update the value whenever you check it." />}
      </Section>

      {closed.length > 0 && (
        <Section title="Closed">
          {closed.map((x, i) => <Row key={x.id} title={x.name} last={i === closed.length - 1} onPress={() => router.push({ pathname: x.path, params: { id: x.id } })} />)}
        </Section>
      )}
    </Page>
  );
}
