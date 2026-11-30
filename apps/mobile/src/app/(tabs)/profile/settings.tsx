import * as Application from 'expo-application';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Linking, ScrollView } from 'react-native';
import { Group, Notice, Row, SwitchRow } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { askPermission } from '@/lib/reminders';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

export default function Settings() {
  const {
    api,
    profile,
    user,
    t,
    language,
    setLanguage,
    theme,
    setTheme,
    saveProfile,
    signOut,
    deleteEverything,
    queueLength,
  } = useApp();
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err, t));
    }
  };
  const reminders = (on: boolean) =>
    run(async () => {
      if (on && !(await askPermission())) {
        Alert.alert(t.settings.remindersDenied, undefined, [
          { text: t.common.cancel, style: 'cancel' },
          { text: t.voice.openSettings, onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      await saveProfile({ remindersEnabled: on });
    });
  const exportData = () =>
    run(async () => {
      const f = new File(Paths.cache, 'talewalk-export.json');
      if (!f.exists) f.create();
      f.write(await api.exportData());
      await Sharing.shareAsync(f.uri, { mimeType: 'application/json', UTI: 'public.json' });
    });
  const askSignOut = () => {
    if (!user?.isGuest && !queueLength) return void run(signOut);
    Alert.alert(t.settings.signOut, user?.isGuest ? t.settings.signOutGuest : t.settings.unsent, [
      { text: t.common.cancel, style: 'cancel' },
      ...(user?.isGuest
        ? [{ text: t.profile.saveTitle, onPress: () => router.push('/upgrade') }]
        : []),
      {
        text: user?.isGuest ? t.settings.signOutGuestYes : t.settings.signOut,
        style: 'destructive' as const,
        onPress: () => void run(signOut),
      },
    ]);
  };
  const askDelete = () => {
    haptic.warning();
    Alert.alert(t.settings.deleteTitle, t.settings.deleteText, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.common.delete, style: 'destructive', onPress: () => void run(deleteEverything) },
    ]);
  };
  // Reading the consent text is the way to switch on; switching off is one tap.
  const consent = (kind: 'ai' | 'voice', on: boolean) =>
    on
      ? router.push(`/consent?kind=${kind}`)
      : void run(() => saveProfile(kind === 'ai' ? { aiConsent: false } : { voiceConsent: false }));
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.l, gap: S.xl, paddingBottom: 100 }}
    >
      {error ? <Notice text={error} /> : null}
      <Group>
        <Row label={t.settings.signedInAs} value={user?.email ?? t.settings.guest} />
        <Row
          label={t.settings.companion}
          value={profile?.characterName ?? ''}
          chevron
          last
          onPress={() => router.push('/companion')}
        />
      </Group>
      <Group title={t.settings.language}>
        {(['system', 'da', 'en'] as const).map((l, i) => (
          <Row
            key={l}
            label={
              l === 'system'
                ? t.settings.system
                : l === 'da'
                  ? t.settings.danish
                  : t.settings.english
            }
            selected={language === l}
            onPress={() => setLanguage(l)}
            last={i === 2}
            testID={`lang-${l}`}
          />
        ))}
      </Group>
      <Group footer={t.settings.remindersText}>
        <SwitchRow
          label={t.settings.reminders}
          value={profile?.remindersEnabled ?? false}
          onChange={(v) => void reminders(v)}
          last
        />
      </Group>
      <Group title={t.settings.ai} footer={t.settings.aiFooter}>
        <SwitchRow
          label={t.settings.aiText}
          value={profile?.aiConsent ?? false}
          onChange={(v) => consent('ai', v)}
          testID="switch-ai"
        />
        <SwitchRow
          label={t.settings.voice}
          value={profile?.voiceConsent ?? false}
          onChange={(v) => consent('voice', v)}
          last
          testID="switch-voice"
        />
      </Group>
      <Group title={t.settings.appearance}>
        {(['system', 'light', 'dark'] as const).map((v, i) => (
          <Row
            key={v}
            label={t.settings[v]}
            selected={theme === v}
            onPress={() => setTheme(v)}
            last={i === 2}
          />
        ))}
      </Group>
      <Group title={t.settings.data}>
        <Row
          label={t.settings.export}
          icon="square.and.arrow.up"
          onPress={() => void exportData()}
        />
        <Row
          label={user?.isGuest ? t.settings.deleteGuest : t.settings.deleteAccount}
          danger
          icon="trash"
          onPress={askDelete}
          last
          testID="delete-account"
        />
      </Group>
      <Group title={t.settings.about}>
        <Row label={t.settings.privacy} chevron onPress={() => router.push('/privacy')} />
        <Row
          label={t.settings.contact}
          value={t.common.contact}
          onPress={() => void Linking.openURL(`mailto:${t.common.contact}`).catch(() => undefined)}
        />
        <Row
          label={t.settings.version}
          value={`${Application.nativeApplicationVersion ?? ''} (${Application.nativeBuildVersion ?? ''})`}
          last
        />
      </Group>
      <Group>
        <Row label={t.settings.signOut} onPress={askSignOut} last testID="sign-out" />
      </Group>
    </ScrollView>
  );
}
