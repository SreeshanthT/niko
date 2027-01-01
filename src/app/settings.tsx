import Constants from 'expo-constants';
import { router } from 'expo-router';
import { canLock, unlock } from '@/components/Lock';
import { Toggle } from '@/components/Toggle';
import { Bar, Chips, Field, Page, Row, Section, T } from '@/components/ui';
import { makeBackup, makeCsv, readBackup } from '@/lib/backup';
import { setting } from '@/lib/calc';
import { shortDay, toDay, today } from '@/lib/dates';
import { confirm, showError, showMessage } from '@/lib/dialogs';
import { pickText, shareText } from '@/lib/files';
import { CURRENCIES, type CurrencyCode } from '@/lib/money';
import { nowIso, save, useData, useMoney, useStore } from '@/store';
import { useColors } from '@/theme';

export default function Settings() {
  const data = useData();
  const c = useColors();
  const { currency } = useMoney();
  const restore = useStore((s) => s.restore);
  const backedUp = setting(data, 'backedUpAt');
  const put = (id: string, value: string) => save({ put: 'settings', row: { id, value } });

  const toggleLock = async (on: boolean) => {
    if (on && !(await canLock())) return showMessage('Set up a screen lock first', 'NiKo uses your phone\'s own fingerprint, face or passcode. Turn one on in the phone\'s settings, then try again.');
    if (await unlock(on ? 'Turn on app lock' : 'Turn off app lock')) await put('lock', on ? '1' : '0');
  };
  const backUp = async () => {
    try {
      await shareText(`NiKo backup ${today()}.json`, makeBackup(data), 'application/json');
      await put('backedUpAt', nowIso());
    } catch (e) { showError('The backup was not saved', e); }
  };
  const bringBack = async () => {
    try {
      const text = await pickText();
      if (!text) return;
      const b = readBackup(text);
      const from = b.savedAt ? ` from ${shortDay(toDay(new Date(b.savedAt)))}` : '';
      if (!(await confirm('Replace everything in NiKo?', `The backup${from} has ${b.data.accounts.length} accounts and ${b.data.transactions.length} entries. It replaces what is on this phone now, and this cannot be undone.`, 'Replace'))) return;
      await restore(b.data);
      showMessage('Backup restored');
    } catch (e) { showError('The backup was not restored', e); }
  };
  const csv = async () => {
    // The mark at the start makes Excel read ₹ and Malayalam correctly.
    try { await shareText(`NiKo entries ${today()}.csv`, `\uFEFF${makeCsv(data)}`, 'text/csv'); } catch (e) { showError('The file was not saved', e); }
  };
  return (
    <Page header={<Bar title="Settings" />}>
      <Field label="Currency" hint="This changes the symbol only. Amounts are not converted.">
        <Chips options={(Object.keys(CURRENCIES) as CurrencyCode[]).map((id) => ({ id, label: CURRENCIES[id].name }))} value={currency} onChange={(v) => put('currency', v)} />
      </Field>
      <Section>
        <Toggle label="App lock" detail="Ask for your fingerprint, face or passcode to open NiKo." value={setting(data, 'lock') === '1'} onChange={toggleLock} />
        <Row icon="shape-outline" title="Categories" detail="Add, rename or hide them" onPress={() => router.push('/categories')} last />
      </Section>
      <Section title="Your data">
        <T color={c.soft} style={{ marginBottom: 4 }}>NiKo has no server, so keep a backup somewhere safe. Backup files are not encrypted.</T>
        <Row icon="content-save-outline" title="Back up" detail={backedUp ? `Last backup ${shortDay(toDay(new Date(backedUp)))}` : 'Never backed up'} onPress={backUp} />
        <Row icon="backup-restore" title="Restore a backup" detail="Replaces everything on this phone" onPress={bringBack} />
        <Row icon="table-arrow-down" title="Export entries to a spreadsheet" detail="CSV, opens in Excel and Google Sheets" onPress={csv} last />
      </Section>
      <Section>
        <T v="strong">NiKo (നികോ) {Constants.expoConfig?.version}</T>
        <T color={c.soft}>From nidhi, treasure, and kosham, treasury.</T>
      </Section>
    </Page>
  );
}
