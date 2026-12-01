import { SegmentedControl } from '@/components/segmented';
import { DEMO, MIN_PASSWORD_LENGTH } from '@talewalk/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Button, Field, Group, Notice } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

/** Signing in (upgrade = false), or moving a guest's journey to an account. */
export function EmailForm({ upgrade, signIn = false }: { upgrade: boolean; signIn?: boolean }) {
  const { api, authenticate, locale, t } = useApp();
  const [tab, setTab] = useState(signIn ? 1 : 0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const signUp = tab === 0;
  const submit = async () => {
    setError('');
    // demo / demo: a journey with sample data, for trying the app (and for App Review).
    if (!upgrade && email.trim().toLowerCase() === DEMO && password.toLowerCase() === DEMO) {
      setBusy(true);
      try {
        await authenticate(() => api.demo(locale));
      } catch (err) {
        setError(errorText(err, t));
      }
      return setBusy(false);
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t.auth.badEmail);
    if (signUp && password.length < MIN_PASSWORD_LENGTH) return setError(t.auth.shortPassword);
    setBusy(true);
    const creds = { email: email.trim(), password };
    try {
      const r = await authenticate(
        (capture) =>
          signUp
            ? api.signUp({ ...creds, name: name.trim() || (email.split('@')[0] ?? '') }, capture)
            : api.signIn(creds, capture),
        { upgrade },
      );
      if (r === 'choose') router.replace('/upgrade?choose=1');
      // After a plain sign-in the guard in _layout closes this screen together with Welcome.
      else if (upgrade) router.dismissAll();
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy(false);
  };
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: S.l, gap: S.l }}
    >
      <SegmentedControl
        values={[t.auth.signUp, t.auth.signIn]}
        selectedIndex={tab}
        onChange={(e) => {
          setTab(e.nativeEvent.selectedSegmentIndex);
          setError('');
        }}
      />
      <Group {...(signUp ? { footer: t.auth.passwordHint } : {})}>
        {signUp ? (
          <Field
            label={t.auth.name}
            value={name}
            onChangeText={setName}
            textContentType="name"
            autoComplete="name"
            maxLength={60}
          />
        ) : null}
        <Field
          label={t.auth.email}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          autoComplete="email"
          testID="field-email"
        />
        <Field
          label={t.auth.password}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType={signUp ? 'newPassword' : 'password'}
          autoComplete={signUp ? 'new-password' : 'current-password'}
          last
          testID="field-password"
        />
      </Group>
      {error ? <Notice text={error} /> : null}
      <Button
        label={signUp ? t.auth.signUp : t.auth.signIn}
        busy={busy}
        onPress={() => void submit()}
        testID="submit"
      />
      {signUp ? null : (
        <Button label={t.auth.forgot} kind="plain" onPress={() => router.push('/forgot')} />
      )}
    </ScrollView>
  );
}
