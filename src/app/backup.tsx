import { getRandomBytes } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Bar, Button, Field, goBack, Input, Meter, Page, T } from '@/components/ui';
import { makeBackup, readBackup } from '@/lib/backup';
import { setting } from '@/lib/calc';
import { shortDay, toDay, today } from '@/lib/dates';
import { confirm, showError, showMessage } from '@/lib/dialogs';
import { isSealed, MIN_PASSWORD, seal, unseal } from '@/lib/encrypt';
import { pickText, shareText } from '@/lib/files';
import { nowIso, save, useData, useStore } from '@/store';
import { useColors } from '@/theme';

export default function Backup() {
  const { mode } = useLocalSearchParams<{ mode?: 'restore' }>();
  return mode === 'restore' ? <Restore /> : <Save />;
}

function Password({ value, onChange, label, error, hint }: { value: string; onChange: (v: string) => void; label: string; error?: string; hint?: string }) {
  return (
    <Field label={label} error={error} hint={hint}>
      <Input value={value} onChangeText={onChange} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" accessibilityLabel={label} maxLength={128} />
    </Field>
  );
}

function Working({ text, part }: { text: string; part: number }) {
  const c = useColors();
  return (
    <>
      <T color={c.soft} style={{ marginTop: 22 }}>{text}</T>
      <Meter part={part} whole={1} height={8} />
    </>
  );
}

function Save() {
  const data = useData();
  const c = useColors();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [tried, setTried] = useState(false);
  const [part, setPart] = useState<number | null>(null);
  const short = password.length < MIN_PASSWORD;

  const share = async (text: string) => {
    await shareText(`NiKo backup ${today()}.json`, text, 'application/json');
    await save({ put: 'settings', row: { id: 'backedUpAt', value: nowIso() } });
    goBack();
  };
  const submit = async () => {
    setTried(true);
    if (short || password !== again) return;
    try {
      setPart(0);
      await share(await seal(makeBackup(data), password, getRandomBytes, setPart));
    } catch (e) { showError('The backup was not saved', e); } finally { setPart(null); }
  };
  const plain = async () => {
    if (!(await confirm('Back up without a password?', 'Anyone who gets the file can read every account, balance and entry in it.', 'Back up anyway'))) return;
    try { await share(makeBackup(data)); } catch (e) { showError('The backup was not saved', e); }
  };
  return (
    <Page header={<Bar modal title="Back up" action={<Button label="Back up" onPress={submit} disabled={part !== null} />} />}>
      <T color={c.soft}>The file is encrypted with your password. Save it outside this phone, in Drive or Files for example.</T>
      <Password label="Password" value={password} onChange={setPassword} error={tried && short ? `Use at least ${MIN_PASSWORD} characters.` : ''} hint="A few unrelated words are strong and easy to remember." />
      <Password label="Password again" value={again} onChange={setAgain} error={tried && password !== again ? 'The passwords do not match.' : ''} />
      <T v="strong" style={{ marginTop: 22 }}>There is no way to recover this password. Without it, the backup cannot be opened.</T>
      {part !== null && <Working text="Encrypting your backup" part={part} />}
      <Button kind="plain" label="Back up without a password" onPress={plain} disabled={part !== null} style={{ marginTop: 28 }} />
    </Page>
  );
}

function Restore() {
  const c = useColors();
  const restore = useStore((s) => s.restore);
  const [file, setFile] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [part, setPart] = useState<number | null>(null);

  const finish = async (text: string) => {
    const b = readBackup(text);
    const from = b.savedAt ? ` from ${shortDay(toDay(new Date(b.savedAt)))}` : '';
    if (!(await confirm('Replace everything in NiKo?', `The backup${from} has ${b.data.accounts.length} accounts and ${b.data.transactions.length} entries. It replaces what is on this phone now, and this cannot be undone.`, 'Replace'))) return;
    await restore(b.data);
    showMessage('Backup restored');
    goBack();
  };
  const choose = async () => {
    try {
      const text = await pickText();
      if (!text) return;
      setFile(null);
      if (isSealed(text)) setFile(text); else await finish(text);
    } catch (e) { showError('The backup was not restored', e); }
  };
  const open = async () => {
    try {
      setPart(0);
      const text = await unseal(file!, password, setPart);
      setPart(null);
      await finish(text);
    } catch (e) { showError('The backup was not restored', e); } finally { setPart(null); }
  };
  return (
    <Page header={<Bar modal title="Restore a backup" />}>
      <T color={c.soft}>Restoring replaces everything on this phone with what is in the backup.</T>
      <Button kind={file ? 'plain' : 'primary'} label={file ? 'Choose another file' : 'Choose backup file'} onPress={choose} disabled={part !== null} style={{ marginTop: 20 }} />
      {file && (
        <>
          <Password label="Backup password" value={password} onChange={setPassword} hint="The password you chose when you made this backup." />
          {part !== null && <Working text="Opening your backup" part={part} />}
          <Button label="Restore" onPress={open} disabled={!password || part !== null} style={{ marginTop: 20 }} />
        </>
      )}
    </Page>
  );
}
