import { mapShapesFor } from '@/lib/welcome-art';
import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { MAP } from '@talewalk/game-art';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoginButtons } from '@/components/login-buttons';
import { Button, Group as Rows, Notice, SwitchRow, T } from '@/components/ui';
import { DIAGNOSTICS } from '@/lib/config';
import { errorText, useApp } from '@/state/app';
import { C, S } from '@/theme';

const ART = mapShapesFor();

export default function Welcome() {
  const { t, startGuest, social } = useApp();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const height = Math.min(300, width * 0.7);
  const ready = () => {
    if (!age) setError(t.welcome.ageNeeded);
    return age;
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: insets.bottom + S.xl }}
    >
      <View accessible accessibilityRole="image" accessibilityLabel={t.welcome.mapLabel}>
        <Canvas style={{ width, height: height + insets.top }}>
          <Group transform={[{ scale: width / MAP.width }]}>
            {ART.map((s, i) => (
              <Path key={i} path={s.d} color={s.fill} opacity={s.opacity ?? 1} />
            ))}
          </Group>
        </Canvas>
      </View>
      <View style={{ padding: S.xl, gap: S.m }}>
        <T v="title" accessibilityRole="header" style={{ fontSize: 34, lineHeight: 40 }}>
          Talewalk
        </T>
        <T v="heading">{t.welcome.tagline}</T>
        <T muted>{t.welcome.text}</T>
        <Rows>
          <SwitchRow
            label={t.welcome.age}
            value={age}
            onChange={(v) => {
              setAge(v);
              setError('');
            }}
            last
            testID="age"
          />
        </Rows>
        {error ? <Notice text={error} /> : null}
        <Button
          label={t.welcome.guest}
          busy={busy}
          onPress={() => ready() && void run(startGuest)}
          testID="guest"
        />
        <LoginButtons
          ready={ready}
          onToken={(provider, token) => void run(() => social(provider, token, false))}
          onError={() => setError(t.auth.socialFailed)}
        />
        <Button
          label={t.welcome.email}
          kind="tinted"
          onPress={() => ready() && router.push('/email')}
          testID="email"
        />
        <Button label={t.welcome.privacy} kind="plain" onPress={() => router.push('/privacy')} />
        {DIAGNOSTICS ? (
          <T v="small" muted testID="build">{`Build ${Application.nativeBuildVersion ?? '–'}`}</T>
        ) : null}
      </View>
    </ScrollView>
  );
}
