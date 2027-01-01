import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Bar, Button, Field, goBack, Input, MoneyInput, Page, Segmented, T } from '@/components/ui';
import { confirm } from '@/lib/dialogs';
import { parseMoney, toInput } from '@/lib/money';
import type { Op } from '@/db/database';
import { newId, nowIso, save, useData } from '@/store';
import { useColors } from '@/theme';

export default function ItemForm() {
  const params = useLocalSearchParams<{ id?: string; planId?: string }>();
  const data = useData();
  const c = useColors();
  const old = data.planItems.find((i) => i.id === params.id);
  const planId = old?.planId ?? params.planId!;
  const [name, setName] = useState(old?.name ?? '');
  const [budget, setBudget] = useState(old ? toInput(old.budget) : '');
  const [priority, setPriority] = useState<'must' | 'nice'>(old?.priority ?? 'must');
  const [tried, setTried] = useState(false);
  const [added, setAdded] = useState('');
  const nameInput = useRef<TextInputInstance>(null);
  const minor = parseMoney(budget);

  const store = async () => {
    setTried(true);
    if (!name.trim() || minor === null) return false;
    return save({ put: 'planItems', row: { id: old?.id ?? newId(), planId, name: name.trim(), budget: minor, priority, createdAt: old?.createdAt ?? nowIso() } });
  };
  const another = async () => {
    if (!(await store())) return;
    setAdded(name.trim());
    setName(''); setBudget(''); setTried(false);
    nameInput.current?.focus();
  };
  const remove = async () => {
    const bought = data.transactions.filter((t) => t.planItemId === old!.id);
    if (!(await confirm(`Delete ${old!.name}?`, bought.length ? 'The purchase stays in your activity.' : 'It is removed from this plan.', 'Delete'))) return;
    const ops: Op[] = bought.map((row) => ({ put: 'transactions', row: { ...row, planItemId: null } }));
    if (await save(...ops, { remove: 'planItems', id: old!.id })) goBack();
  };
  return (
    <Page header={<Bar modal title={old ? 'Edit item' : 'Add item'} action={<Button label="Save" onPress={async () => { if (await store()) goBack(); }} />} />}>
      {!!added && <T color={c.leaf}>Added {added}.</T>}
      <Field label="Item" error={tried && !name.trim() ? 'Name the item.' : ''}>
        <Input ref={nameInput} value={name} onChangeText={setName} placeholder="Study table" maxLength={60} accessibilityLabel="Item name" autoFocus={!old} />
      </Field>
      <Field label="Budget" error={tried && minor === null ? 'Enter the most you want to pay, like 8000.' : ''}>
        <MoneyInput value={budget} onChange={setBudget} label="Item budget" />
      </Field>
      <Field label="How important is it?">
        <Segmented<'must' | 'nice'> value={priority} onChange={setPriority} options={[['must', 'Must have'], ['nice', 'Nice to have']]} />
      </Field>
      {old ? <Button kind="danger" icon="trash-can-outline" label="Delete item" onPress={remove} style={{ marginTop: 28 }} />
        : <Button kind="plain" icon="plus" label="Save and add another" onPress={another} style={{ marginTop: 28 }} />}
    </Page>
  );
}
