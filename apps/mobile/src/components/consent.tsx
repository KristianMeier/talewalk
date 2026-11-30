import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Icon, Notice, T } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

/** One of the two separate consents. Both buttons are equally easy to reach. */
export function Consent({ kind }: { kind: 'ai' | 'voice' }) {
  const { t, saveProfile } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const voice = kind === 'voice';
  const answer = async (yes: boolean) => {
    setBusy(true);
    setError('');
    try {
      await saveProfile(voice ? { voiceConsent: yes } : { aiConsent: yes });
      router.back();
    } catch (err) {
      setError(errorText(err, t));
      setBusy(false);
    }
  };
  return (
    <ScrollView contentContainerStyle={{ padding: S.xl, gap: S.l }}>
      <Icon name={voice ? 'mic.fill' : 'sparkles'} size={40} />
      <T v="title" accessibilityRole="header">
        {voice ? t.consent.voiceTitle : t.consent.aiTitle}
      </T>
      <T>{voice ? t.consent.voiceText : t.consent.aiText}</T>
      <View style={{ gap: S.s }}>
        {(voice ? t.consent.voiceSent : t.consent.aiSent).map((line) => (
          <View key={line} style={{ flexDirection: 'row', gap: S.s }}>
            <Icon name="arrow.up.circle" size={20} />
            <T style={{ flex: 1 }}>{line}</T>
          </View>
        ))}
      </View>
      <T v="strong">{voice ? t.consent.voiceNote : t.consent.never}</T>
      <T>{t.consent.names}</T>
      {voice ? null : <T>{t.consent.terms}</T>}
      {voice ? null : <T muted>{t.consent.without}</T>}
      {error ? <Notice text={error} /> : null}
      <Button
        label={voice ? t.consent.voiceYes : t.consent.aiYes}
        busy={busy}
        onPress={() => void answer(true)}
        testID="consent-yes"
      />
      <Button
        label={voice ? t.consent.voiceNo : t.consent.aiNo}
        kind="tinted"
        disabled={busy}
        onPress={() => void answer(false)}
        testID="consent-no"
      />
      <T v="small" muted>
        {t.consent.change}
      </T>
    </ScrollView>
  );
}
