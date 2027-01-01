import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Toggle } from '@/components/Toggle';
import { Bar, Button, Field, goBack, Icon, Input, Page, Segmented } from '@/components/ui';
import { confirm } from '@/lib/dialogs';
import { CATEGORY_ICONS } from '@/lib/labels';
import type { CategoryKind } from '@/lib/types';
import type { Op } from '@/db/database';
import { newId, save, useData } from '@/store';
import { useColors } from '@/theme';

export default function CategoryForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const data = useData();
  const c = useColors();
  const old = data.categories.find((x) => x.id === id);
  const used = data.transactions.some((t) => t.categoryId === id);
  const [name, setName] = useState(old?.name ?? '');
  const [kind, setKind] = useState<CategoryKind>(old?.kind ?? 'expense');
  const [icon, setIcon] = useState(old?.icon ?? 'tag-outline');
  const [essential, setEssential] = useState(!!old?.essential);
  const [hidden, setHidden] = useState(!!old?.hidden);
  const [tried, setTried] = useState(false);
  const submit = async () => {
    setTried(true);
    if (!name.trim()) return;
    const row = { id: old?.id ?? newId(), name: name.trim(), kind, icon, essential: (kind === 'expense' && essential ? 1 : 0) as 0 | 1, hidden: (hidden ? 1 : 0) as 0 | 1 };
    if (await save({ put: 'categories', row })) goBack();
  };
  const remove = async () => {
    if (!(await confirm(`Delete ${old!.name}?`, 'No entries use it. Any budget for it is removed too.', 'Delete'))) return;
    const ops: Op[] = data.budgets.filter((b) => b.categoryId === id).map((b) => ({ remove: 'budgets', id: b.id }));
    if (await save(...ops, { remove: 'categories', id: old!.id })) goBack();
  };
  return (
    <Page header={<Bar modal title={old ? 'Edit category' : 'Add category'} action={<Button label="Save" onPress={submit} />} />}>
      {!old && <Segmented<CategoryKind> value={kind} onChange={setKind} options={[['expense', 'Spending'], ['income', 'Income']]} />}
      <Field label="Name" error={tried && !name.trim() ? 'Name the category.' : ''}><Input value={name} onChangeText={setName} maxLength={30} accessibilityLabel="Category name" /></Field>
      <Field label="Icon">
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {CATEGORY_ICONS.map((i) => (
            <Pressable key={i} onPress={() => setIcon(i)} accessibilityRole="radio" accessibilityState={{ checked: i === icon }} accessibilityLabel={i.replace(/-outline$/, '').replace(/-/g, ' ')}
              style={{ width: 46, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: i === icon ? c.action : c.surface }}>
              <Icon name={i} color={i === icon ? c.onAction : c.soft} />
            </Pressable>
          ))}
        </View>
      </Field>
      {kind === 'expense' && <Toggle label="Essential" detail="You would still pay for this if your income stopped." value={essential} onChange={setEssential} />}
      {old && <Toggle label="Hide when adding entries" detail="Past entries keep it." value={hidden} onChange={setHidden} />}
      {old && !used && <Button kind="danger" icon="trash-can-outline" label="Delete category" onPress={remove} style={{ marginTop: 28 }} />}
    </Page>
  );
}
