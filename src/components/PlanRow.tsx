import { router } from 'expo-router';
import { planStats } from '@/lib/calc';
import { shortDay, today } from '@/lib/dates';
import type { Data, Plan } from '@/lib/types';
import { useMoney } from '@/store';
import { Meter, Row } from './ui';

export function PlanRow({ plan, data, last }: { plan: Plan; data: Data; last?: boolean }) {
  const { money } = useMoney();
  const p = planStats(data, plan, today());
  const items = p.count ? `${p.bought} of ${p.count} bought` : 'No items yet';
  return (
    <Row title={plan.name} detail={plan.targetDay ? `${items}, by ${shortDay(plan.targetDay)}` : items}
      amount={money(p.budget)} amountDetail={p.spent ? `${money(p.spent)} spent` : 'budget'} last={last}
      onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: plan.id } })}>
      {p.spent > 0 && <Meter part={p.spent} whole={p.budget} />}
    </Row>
  );
}
