import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { LoginButtons } from '@/components/login-buttons';
import { Button, Notice, T } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

/** Guest → account. Nothing is merged: when both have a journey, the user chooses one. */
export default function Upgrade() {
  const { choose } = useLocalSearchParams<{ choose?: string }>();
  const { t, social, finishUpgrade, cancelUpgrade } = useApp();
  const [choosing, setChoosing] = useState(choose === '1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Closing the sheet without choosing goes back to the guest.
  useEffect(() => () => void cancelUpgrade(), [cancelUpgrade]);
  const run = async (fn: () => Promise<'done' | 'choose'>) => {
    setBusy(true);
    setError('');
    try {
      if ((await fn()) === 'choose') setChoosing(true);
      else {
        Alert.alert(t.upgrade.done);
        router.dismissAll();
      }
    } catch (err) {
      setError(errorText(err, t));
      setChoosing(false);
    }
    setBusy(false);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: S.xl, gap: S.l }}>
      {error ? <Notice text={error} /> : null}
      {choosing ? (
        <>
          <T v="heading" accessibilityRole="header">
            {t.upgrade.chooseTitle}
          </T>
          <T>{t.upgrade.chooseText}</T>
          <Button
            label={t.upgrade.keepGuest}
            busy={busy}
            onPress={() => void run(() => finishUpgrade('guest'))}
          />
          <Button
            label={t.upgrade.keepAccount}
            kind="tinted"
            disabled={busy}
            onPress={() => void run(() => finishUpgrade('account'))}
          />
        </>
      ) : (
        <>
          <T>{t.upgrade.text}</T>
          <LoginButtons
            ready={async () => true}
            onToken={(p, token) => void run(() => social(p, token, true))}
            onError={() => setError(t.auth.socialFailed)}
          />
          <Button
            label={t.welcome.email}
            kind="tinted"
            busy={busy}
            onPress={() => router.push('/upgrade-email')}
          />
        </>
      )}
    </ScrollView>
  );
}
