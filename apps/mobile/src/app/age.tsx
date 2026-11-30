import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Button, Notice, T } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

/** Apple and Google users have not passed our form, so the server waits for this. */
export default function Age() {
  const { api, refresh, t, signOut, deleteEverything } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy(false);
  };
  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: S.xl, gap: S.l }}
    >
      <T v="title" accessibilityRole="header">
        {t.auth.ageTitle}
      </T>
      <T>{t.auth.ageText}</T>
      {error ? <Notice text={error} /> : null}
      <Button
        label={t.auth.ageConfirm}
        busy={busy}
        onPress={() =>
          void run(async () => {
            await api.confirmAge();
            await refresh();
          })
        }
      />
      <Button label={t.settings.signOut} kind="tinted" onPress={() => void run(signOut)} />
      <Button
        label={t.settings.deleteAccount}
        kind="danger"
        onPress={() => void run(deleteEverything)}
      />
    </ScrollView>
  );
}
