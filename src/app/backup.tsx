import type { File } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Bar, Button, Field, goBack, Input, Page, T } from '@/components/ui';
import { makeBackup, readBackup } from '@/lib/backup';
import { setting } from '@/lib/calc';
import { shortDay, toDay, today } from '@/lib/dates';
import { confirm, showError, showMessage } from '@/lib/dialogs';
import { pickBackup, shareFile, shareText } from '@/lib/files';
import { MIN_PASSWORD, seal, unseal } from '@/lib/sealed';
import { canEncrypt } from '@/db/open';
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

function Save() {
  const data = useData();
  const c = useColors();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [tried, setTried] = useState(false);
  const [canSeal, setCanSeal] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => { canEncrypt().then(setCanSeal); }, []);
  const short = password.length < MIN_PASSWORD;

  const done = async () => {
    await save({ put: 'settings', row: { id: 'backedUpAt', value: nowIso() } });
    goBack();
  };
  const submit = async () => {
    setTried(true);
    if (short || password !== again) return;
    setBusy(true);
    try {
      await shareFile(`NiKo backup ${today()}.niko`, 'application/octet-stream', (file) => seal(makeBackup(data), password, file));
      await done();
    } catch (e) { showError('The backup was not saved', e); } finally { setBusy(false); }
  };
  const plain = async () => {
    if (!(await confirm('Back up without a password?', 'Anyone who gets the file can read every account, balance and entry in it.', 'Back up anyway'))) return;
    try {
      await shareText(`NiKo backup ${today()}.json`, makeBackup(data), 'application/json');
      await done();
    } catch (e) { showError('The backup was not saved', e); }
  };
  const withoutPassword = <Button kind="plain" label="Back up without a password" onPress={plain} disabled={busy} style={{ marginTop: 28 }} />;
  if (!canSeal) {
    return (
      <Page header={<Bar modal title="Back up" />}>
        <T color={c.soft}>Password protection works only in the installed app, not in Expo Go or a browser.</T>
        {withoutPassword}
      </Page>
    );
  }
  return (
    <Page header={<Bar modal title="Back up" action={<Button label={busy ? 'Encrypting' : 'Back up'} onPress={submit} disabled={busy} />} />}>
      <T color={c.soft}>The file is encrypted with your password. Save it outside this phone, in Drive or Files for example.</T>
      <Password label="Password" value={password} onChange={setPassword} error={tried && short ? `Use at least ${MIN_PASSWORD} characters.` : ''} hint="A few unrelated words are strong and easy to remember." />
      <Password label="Password again" value={again} onChange={setAgain} error={tried && password !== again ? 'The passwords do not match.' : ''} />
      <T v="strong" style={{ marginTop: 22 }}>There is no way to recover this password. Without it, the backup cannot be opened.</T>
      {withoutPassword}
    </Page>
  );
}

function Restore() {
  const c = useColors();
  const restore = useStore((s) => s.restore);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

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
      const picked = await pickBackup();
      if (!picked) return;
      setFile('sealed' in picked ? picked.sealed : null);
      if ('text' in picked) await finish(picked.text);
    } catch (e) { showError('The backup was not restored', e); }
  };
  const open = async () => {
    setBusy(true);
    try {
      await finish(await unseal(file!, password));
    } catch (e) { showError('The backup was not restored', e); } finally { setBusy(false); }
  };
  return (
    <Page header={<Bar modal title="Restore a backup" />}>
      <T color={c.soft}>Restoring replaces everything on this phone with what is in the backup.</T>
      <Button kind={file ? 'plain' : 'primary'} label={file ? 'Choose another file' : 'Choose backup file'} onPress={choose} disabled={busy} style={{ marginTop: 20 }} />
      {file && (
        <>
          <Password label="Backup password" value={password} onChange={setPassword} hint="The password you chose when you made this backup." />
          <Button label="Restore" onPress={open} disabled={!password || busy} style={{ marginTop: 20 }} />
        </>
      )}
    </Page>
  );
}
