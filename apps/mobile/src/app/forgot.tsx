import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Button, Field, Group, Notice, T } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

export default function Forgot() {
  const { api, t } = useApp();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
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
  const reset = () =>
    run(async () => {
      await api.resetPassword({ email: email.trim(), otp: otp.trim(), password });
      Alert.alert(t.auth.resetDone, undefined, [
        { text: t.common.ok, onPress: () => router.back() },
      ]);
    });
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: S.l, gap: S.l }}
    >
      <T muted>{t.auth.forgotText}</T>
      <Group>
        <Field
          label={t.auth.email}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          last={!sent}
        />
        {sent ? (
          <>
            <Field
              label={t.auth.code}
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              maxLength={6}
            />
            <Field
              label={t.auth.newPassword}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="newPassword"
              last
            />
          </>
        ) : null}
      </Group>
      {error ? <Notice text={error} /> : null}
      {sent ? <Button label={t.auth.reset} busy={busy} onPress={() => void reset()} /> : null}
      <Button
        label={t.auth.sendCode}
        kind={sent ? 'tinted' : 'filled'}
        busy={busy && !sent}
        disabled={!email.includes('@')}
        onPress={() =>
          void run(async () => {
            await api.requestReset(email.trim());
            setSent(true);
          })
        }
      />
    </ScrollView>
  );
}
