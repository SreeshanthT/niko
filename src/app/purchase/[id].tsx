import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Bar, Button, Empty, Icon, IconButton, Meter, Page, Section, T } from '@/components/ui';
import { planStats, treasury } from '@/lib/calc';
import { shortDay, today } from '@/lib/dates';
import type { PlanItem } from '@/lib/types';
import { save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

export default function PurchasePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const now = today();
  const plan = data.plans.find((p) => p.id === id);
  if (!plan) return <Page header={<Bar title="Plan" />}><T>This plan is no longer here.</T></Page>;
  const p = planStats(data, plan, now);
  const items = data.planItems.filter((i) => i.planId === id).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const groups: [string, PlanItem[]][] = [
    ['Must have', items.filter((i) => i.priority === 'must' && !p.spentByItem.has(i.id))],
    ['Nice to have', items.filter((i) => i.priority === 'nice' && !p.spentByItem.has(i.id))],
    ['Bought', items.filter((i) => p.spentByItem.has(i.id))],
  ];
  const over = p.forecast - p.budget;
  const free = treasury(data, now).free;
  const add = () => router.push({ pathname: '/item-form', params: { planId: id } });

  const toggle = (item: PlanItem) => {
    const t = data.transactions.find((x) => x.planItemId === item.id);
    router.push({ pathname: '/entry', params: t ? { id: t.id } : { itemId: item.id, type: 'expense' } });
  };
  return (
    <Page header={<Bar title={plan.name} action={<IconButton name="pencil-outline" label="Edit plan" onPress={() => router.push({ pathname: '/plan-form', params: { id } })} />} />}>
      <T color={c.soft}>{plan.targetDay ? `Budget, buy by ${shortDay(plan.targetDay)}` : 'Budget'}</T>
      <T v="display">{money(p.budget)}</T>
      {p.count > 0 && (
        <>
          <Meter part={p.spent} whole={p.budget} height={10} />
          <T color={c.soft} style={{ marginTop: 8 }}>{money(p.spent)} spent, {money(p.remaining)} still to buy</T>
          {over > 0 && <T color={c.alert}>On course to go {money(over)} over. Trim an item or raise the budget.</T>}
          {over < 0 && <T color={c.leaf}>{money(-over)} under budget so far.</T>}
          {p.remaining > 0 && (free >= p.remaining
            ? <T color={c.soft}>You have enough free money for the rest.</T>
            : p.perMonth !== null && <T color={c.soft}>Set aside {money(Math.ceil(p.perMonth / 100) * 100)} a month to buy the rest in time.</T>)}
        </>
      )}
      {!items.length && <Section><Empty title="What do you need to buy?" text="Add each item with the most you want to pay for it." action={{ label: 'Add item', onPress: add }} /></Section>}
      {groups.map(([title, list]) => list.length > 0 && (
        <Section key={title} title={title}>
          {list.map((item, n) => {
            const paid = p.spentByItem.get(item.id);
            const diff = paid === undefined ? 0 : paid - item.budget;
            return (
              <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: n === list.length - 1 ? 0 : StyleSheet.hairlineWidth, borderColor: c.line }}>
                <Pressable onPress={() => toggle(item)} accessibilityRole="checkbox" accessibilityState={{ checked: paid !== undefined }}
                  accessibilityLabel={paid === undefined ? `Buy ${item.name}` : `${item.name}, bought. Open the purchase`} style={{ width: 44, height: 56, justifyContent: 'center' }}>
                  <Icon name={paid === undefined ? 'checkbox-blank-circle-outline' : 'check-circle'} size={26} color={paid === undefined ? c.soft : c.leaf} />
                </Pressable>
                <Pressable onPress={() => router.push({ pathname: '/item-form', params: { id: item.id } })} accessibilityRole="button"
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
                  <T style={{ flex: 1 }}>{item.name}</T>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T v="strong">{money(paid ?? item.budget)}</T>
                    {diff !== 0 && <T v="small" color={diff > 0 ? c.alert : c.leaf}>{money(Math.abs(diff))} {diff > 0 ? 'over' : 'saved'}</T>}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </Section>
      ))}
      {items.length > 0 && (
        <View style={{ gap: 10, marginTop: 24 }}>
          <Button icon="plus" label="Add item" onPress={add} />
          <Button kind="plain" label={plan.done ? 'Reopen plan' : 'Finish plan'} onPress={() => save({ put: 'plans', row: { ...plan, done: plan.done ? 0 : 1 } })} />
        </View>
      )}
    </Page>
  );
}
