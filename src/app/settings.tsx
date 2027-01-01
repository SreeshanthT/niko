import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { canLock, unlock } from '@/components/Lock';
import { Toggle } from '@/components/Toggle';
import { Bar, Chips, Field, Page, Row, Section, T } from '@/components/ui';
import { makeCsv } from '@/lib/backup';
import { setting } from '@/lib/calc';
import { shortDay, toDay, today } from '@/lib/dates';
import { confirm, showError, showMessage } from '@/lib/dialogs';
import { shareText } from '@/lib/files';
import { CURRENCIES, type CurrencyCode } from '@/lib/money';
import { save, useData, useMoney } from '@/store';
import { useColors } from '@/theme';

export default function Settings() {
  const data = useData();
  const c = useColors();
  const { currency } = useMoney();
  const backedUp = setting(data, 'backedUpAt');
  const put = (id: string, value: string) => save({ put: 'settings', row: { id, value } });

  const toggleLock = async (on: boolean) => {
    if (on && !(await canLock())) return showMessage('Set up a screen lock first', 'NiKo uses your phone\'s own fingerprint, face or passcode. Turn one on in the phone\'s settings, then try again.');
    if (await unlock(on ? 'Turn on app lock' : 'Turn off app lock')) await put('lock', on ? '1' : '0');
  };
  const csv = async () => {
    if (!(await confirm('Export without protection?', 'Spreadsheet files cannot be locked by NiKo. Anyone who gets the file can read your entries.', 'Export'))) return;
    // The mark at the start makes Excel read ₹ and Malayalam correctly.
    try { await shareText(`NiKo entries ${today()}.csv`, `\uFEFF${makeCsv(data)}`, 'text/csv'); } catch (e) { showError('The file was not saved', e); }
  };
  return (
    <Page header={<Bar title="Settings" />}>
      <Field label="Currency" hint="This changes the symbol only. Amounts are not converted.">
        <Chips options={(Object.keys(CURRENCIES) as CurrencyCode[]).map((id) => ({ id, label: CURRENCIES[id].name }))} value={currency} onChange={(v) => put('currency', v)} />
      </Field>
      <Section>
        <Toggle label="App lock" detail={Platform.OS === 'android' ? 'Ask for your fingerprint, face or passcode to open NiKo. Screenshots are blocked while this is on.' : 'Ask for your face, fingerprint or passcode to open NiKo.'} value={setting(data, 'lock') === '1'} onChange={toggleLock} />
        <Row icon="shape-outline" title="Categories" detail="Add, rename or hide them" onPress={() => router.push('/categories')} last />
      </Section>
      <Section title="Your data">
        <T color={c.soft} style={{ marginBottom: 4 }}>NiKo has no server, so keep a backup outside this phone. Deleting the app deletes its data.</T>
        <Row icon="content-save-outline" title="Back up" detail={backedUp ? `Last backup ${shortDay(toDay(new Date(backedUp)))}` : 'Never backed up'} onPress={() => router.push('/backup')} />
        <Row icon="backup-restore" title="Restore a backup" detail="Replaces everything on this phone" onPress={() => router.push({ pathname: '/backup', params: { mode: 'restore' } })} />
        <Row icon="table-arrow-down" title="Export entries to a spreadsheet" detail="CSV, opens in Excel and Google Sheets" onPress={csv} last />
      </Section>
      <Section>
        <T v="strong">NiKo (നികോ) {Constants.expoConfig?.version}</T>
        <T color={c.soft}>From nidhi, treasure, and kosham, treasury.</T>
      </Section>
    </Page>
  );
}
