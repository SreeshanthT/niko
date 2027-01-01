import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Entry, newestFirst } from '@/components/Entry';
import { Bar, Button, goBack, IconButton, Page, Section, T } from '@/components/ui';
import { accountBalances } from '@/lib/calc';
import { confirm, showMessage } from '@/lib/dialogs';
import { ACCOUNT_TYPES } from '@/lib/labels';
import type { Op } from '@/db/database';
import { save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

const STEP = 50;
export default function AccountPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const [shown, setShown] = useState(STEP);
  const account = data.accounts.find((a) => a.id === id);
  if (!account) return <Page header={<Bar title="Account" />}><T>This account is no longer here.</T></Page>;
  const balance = accountBalances(data).get(id)!;
  const entries = data.transactions.filter((t) => t.accountId === id || t.toAccountId === id).sort(newestFirst);
  const mark = data.earmarks.find((e) => e.sourceId === id);

  const close = async () => {
    if (balance !== 0) return showMessage('This account is not empty', `Move the remaining ${money(balance)} to another account, or correct the balance to 0, then close it.`);
    if (!(await confirm(`Close ${account.name}?`, 'Its entries stay in your history. You can reopen it later.', 'Close account'))) return;
    const ops: Op[] = [{ put: 'accounts', row: { ...account, closed: 1 } }];
    if (mark) ops.push({ remove: 'earmarks', id: mark.id });
    await save(...ops);
  };
  const remove = async () => {
    if (!(await confirm(`Delete ${account.name}?`, 'It has no entries, so nothing else changes.', 'Delete'))) return;
    const ops: Op[] = [{ remove: 'accounts', id }];
    if (mark) ops.unshift({ remove: 'earmarks', id: mark.id });
    if (await save(...ops)) goBack();
  };
  return (
    <Page header={<Bar title={account.name} action={<IconButton name="pencil-outline" label="Edit account" onPress={() => router.push({ pathname: '/account-form', params: { id } })} />} />}>
      <T color={c.soft}>{account.closed ? 'Closed' : balance < 0 && account.type === 'card' ? 'You owe' : ACCOUNT_TYPES[account.type].label}</T>
      <T v="display" color={balance < 0 ? c.alert : undefined}>{money(account.type === 'card' ? Math.abs(balance) : balance)}</T>
      {mark && <T color={c.soft}>{money(Math.min(mark.amount, Math.max(0, balance)))} of this is your emergency fund.</T>}
      {!account.closed && (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Button label="Add entry" onPress={() => router.push({ pathname: '/entry', params: { accountId: id } })} style={{ flex: 1 }} />
          <Button kind="plain" label="Move money" onPress={() => router.push({ pathname: '/entry', params: { accountId: id, type: 'transfer' } })} style={{ flex: 1 }} />
        </View>
      )}
      <Section title="Entries">
        {entries.slice(0, shown).map((t, i) => <Entry key={t.id} t={t} data={data} view={id} showDay last={i === Math.min(shown, entries.length) - 1} />)}
        {!entries.length && <T color={c.soft}>No entries for this account yet.</T>}
        {entries.length > shown && <Button kind="plain" label="Show older entries" onPress={() => setShown(shown + STEP)} />}
      </Section>
      <View style={{ marginTop: 28 }}>
        {account.closed ? <Button kind="plain" label="Reopen account" onPress={() => save({ put: 'accounts', row: { ...account, closed: 0 } })} />
          : entries.length ? <Button kind="danger" label="Close account" onPress={close} />
            : <Button kind="danger" label="Delete account" onPress={remove} />}
      </View>
    </Page>
  );
}
