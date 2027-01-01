import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { DateField } from '@/components/DateField';
import { Bar, Button, Field, goBack, Input, MoneyInput, Page } from '@/components/ui';
import { addDays, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { parseMoney, toInput } from '@/lib/money';
import type { Op } from '@/db/database';
import { newId, nowIso, save, useData } from '@/store';

export default function PlanForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const data = useData();
  const old = data.plans.find((p) => p.id === id);
  const [name, setName] = useState(old?.name ?? '');
  const [budget, setBudget] = useState(old?.budget ? toInput(old.budget) : '');
  const [target, setTarget] = useState(old?.targetDay ?? null);
  const [tried, setTried] = useState(false);
  const minor = budget.trim() === '' ? null : parseMoney(budget) || undefined;

  const submit = async () => {
    setTried(true);
    if (!name.trim() || minor === undefined) return;
    const row = { id: old?.id ?? newId(), name: name.trim(), budget: minor, targetDay: target, done: old?.done ?? (0 as const), createdAt: old?.createdAt ?? nowIso() };
    if (!(await save({ put: 'plans', row }))) return;
    if (old) goBack(); else router.replace({ pathname: '/purchase/[id]', params: { id: row.id } });
  };
  const remove = async () => {
    if (!(await confirm(`Delete ${old!.name}?`, 'The plan and its items go away. What you already bought stays in your activity.', 'Delete'))) return;
    const items = data.planItems.filter((i) => i.planId === old!.id);
    const ids = new Set(items.map((i) => i.id));
    const ops: Op[] = data.transactions.filter((t) => t.planItemId && ids.has(t.planItemId)).map((row) => ({ put: 'transactions', row: { ...row, planItemId: null } }));
    ops.push(...items.map((i): Op => ({ remove: 'planItems', id: i.id })), { remove: 'plans', id: old!.id });
    router.dismissTo({ pathname: '/plan', params: { show: 'purchases' } });
    await save(...ops);
  };
  return (
    <Page header={<Bar modal title={old ? 'Edit plan' : 'Plan a purchase'} action={<Button label="Save" onPress={submit} />} />}>
      <Field label="What are you planning?" error={tried && !name.trim() ? 'Give the plan a name.' : ''}>
        <Input value={name} onChangeText={setName} placeholder="Home office setup" maxLength={60} accessibilityLabel="Plan name" autoFocus={!old} />
      </Field>
      <Field label="Overall budget" error={tried && minor === undefined ? 'Enter an amount above 0, or leave it empty.' : ''} hint="Optional. Without one, the plan uses the total of its item budgets.">
        <MoneyInput value={budget} onChange={setBudget} label="Overall budget" />
      </Field>
      <Field label="Buy by" hint={target ? undefined : 'Optional. With a date, NiKo shows how much to set aside each month.'}>
        {target ? (
          <>
            <DateField value={target} onChange={setTarget} />
            <Button kind="plain" label="Remove date" onPress={() => setTarget(null)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
          </>
        ) : <Button kind="plain" icon="calendar-blank-outline" label="Choose a date" onPress={() => setTarget(addDays(today(), 90))} style={{ alignSelf: 'flex-start' }} />}
      </Field>
      {old && <Button kind="danger" icon="trash-can-outline" label="Delete plan" onPress={remove} style={{ marginTop: 28 }} />}
    </Page>
  );
}
