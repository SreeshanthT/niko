import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Entry, newestFirst } from '@/components/Entry';
import { Bar, Button, goBack, IconButton, Page, Row, Section, T } from '@/components/ui';
import { investmentStats } from '@/lib/calc';
import { shortDay, toDay } from '@/lib/dates';
import { confirm, showMessage } from '@/lib/dialogs';
import { INVESTMENT_KINDS } from '@/lib/labels';
import { percent } from '@/lib/money';
import type { Op } from '@/db/database';
import { save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

export default function InvestmentPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const c = useColors();
  const { money } = useMoney();
  const inv = data.investments.find((i) => i.id === id);
  if (!inv) return <Page header={<Bar title="Investment" />}><T>This investment is no longer here.</T></Page>;
  const s = investmentStats(inv, data.transactions);
  const entries = data.transactions.filter((t) => t.investmentId === id).sort(newestFirst);
  const mark = data.earmarks.find((e) => e.sourceId === id);
  const edit = () => router.push({ pathname: '/investment-form', params: { id } });
  const entry = (type: 'invest' | 'redeem') => router.push({ pathname: '/entry', params: { type, investmentId: id } });

  const close = async () => {
    if (s.value > 0) return showMessage('This investment still has value', `Record taking out the remaining ${money(s.value)}, or update its value to 0, then close it.`);
    if (!(await confirm(`Close ${inv.name}?`, 'Its entries stay in your history. You can reopen it later.', 'Close'))) return;
    const ops: Op[] = [{ put: 'investments', row: { ...inv, closed: 1 } }];
    if (mark) ops.push({ remove: 'earmarks', id: mark.id });
    await save(...ops);
  };
  const remove = async () => {
    if (!(await confirm(`Delete ${inv.name}?`, 'It has no entries, so no account balance changes.', 'Delete'))) return;
    const ops: Op[] = [{ remove: 'investments', id }];
    if (mark) ops.push({ remove: 'earmarks', id: mark.id });
    if (await save(...ops)) goBack();
  };
  return (
    <Page header={<Bar title={inv.name} action={<IconButton name="pencil-outline" label="Edit investment" onPress={edit} />} />}>
      <T color={c.soft}>{INVESTMENT_KINDS[inv.kind].label}{inv.closed ? ', closed' : ''}</T>
      <T v="display">{money(s.value)}</T>
      <T color={s.gain < 0 ? c.alert : c.leaf}>{money(s.gain, { sign: true })}{s.gainPercent !== null ? ` (${percent(s.gainPercent)})` : ''}</T>
      {!inv.closed && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
          <Button label="Put money in" onPress={() => entry('invest')} style={{ flexGrow: 1 }} />
          <Button kind="plain" label="Take out" onPress={() => entry('redeem')} style={{ flexGrow: 1 }} />
          <Button kind="plain" label="Update value" onPress={edit} style={{ flexGrow: 1 }} />
        </View>
      )}
      <Section>
        <Row title="Put in" amount={money(s.invested)} />
        {s.withdrawn > 0 && <Row title="Taken out" amount={money(s.withdrawn)} />}
        {mark && <Row title="Kept as emergency fund" amount={money(Math.min(mark.amount, s.value))} />}
        <Row title="Value last entered" amount={shortDay(toDay(new Date(inv.valuedAt)))} last />
      </Section>
      <Section title="Entries">
        {entries.map((t, i) => <Entry key={t.id} t={t} data={data} showDay last={i === entries.length - 1} />)}
        {!entries.length && <T color={c.soft}>Money you put in or take out from now on shows up here.</T>}
      </Section>
      <View style={{ marginTop: 28 }}>
        {inv.closed ? <Button kind="plain" label="Reopen investment" onPress={() => save({ put: 'investments', row: { ...inv, closed: 0 } })} />
          : entries.length ? <Button kind="danger" label="Close investment" onPress={close} /> : <Button kind="danger" label="Delete investment" onPress={remove} />}
      </View>
    </Page>
  );
}
