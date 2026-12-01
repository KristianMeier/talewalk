import { mapShapesFor } from '@/lib/welcome-art';
import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { MAP } from '@talewalk/game-art';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoginButtons } from '@/components/login-buttons';
import { Button, Notice, T } from '@/components/ui';
import { DIAGNOSTICS } from '@/lib/config';
import { errorText, useApp } from '@/state/app';
import { C, S } from '@/theme';

const ART = mapShapesFor();

export default function Welcome() {
  const { t, startGuest, social } = useApp();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const confirmed = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const height = Math.min(200, width * 0.4);
  /** Every way in asks for the age first, once, with the system's own dialog. */
  const ready = () =>
    new Promise<boolean>((resolve) => {
      if (confirmed.current) return resolve(true);
      setError('');
      Alert.alert(t.welcome.ageTitle, t.welcome.ageText, [
        {
          text: t.welcome.ageNo,
          style: 'cancel',
          onPress: () => {
            setError(t.welcome.ageText);
            resolve(false);
          },
        },
        {
          text: t.welcome.age,
          onPress: () => {
            confirmed.current = true;
            resolve(true);
          },
        },
      ]);
    });
  const email = async (mode: 'up' | 'in') => {
    if (await ready()) router.push(mode === 'in' ? '/email?mode=in' : '/email');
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
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: S.xl }}>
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
          <T v="title" accessibilityRole="header" style={st.center}>
            {t.welcome.title}
          </T>
          <T muted style={st.center}>
            {t.welcome.tagline}
          </T>
          {error ? <Notice text={error} /> : null}
          <Button
            label={t.welcome.useEmail}
            disabled={busy}
            onPress={() => void email('up')}
            testID="email"
          />
          <View style={st.or}>
            <View style={st.line} />
            <T v="small" muted>
              {t.welcome.or}
            </T>
            <View style={st.line} />
          </View>
          <LoginButtons
            ready={ready}
            onToken={(provider, token) => void run(() => social(provider, token, false))}
            onError={() => setError(t.auth.socialFailed)}
          />
          <Button
            label={t.welcome.guest}
            kind="tinted"
            busy={busy}
            onPress={() => void ready().then((ok) => (ok ? run(startGuest) : undefined))}
            testID="guest"
          />
          <Button label={t.welcome.privacy} kind="plain" onPress={() => router.push('/privacy')} />
          {DIAGNOSTICS ? (
            <T v="small" muted style={st.center} testID="build">
              {`Build ${Application.nativeBuildVersion ?? '–'}`}
            </T>
          ) : null}
        </View>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t.welcome.haveAccount} ${t.auth.signIn}`}
        disabled={busy}
        onPress={() => void email('in')}
        testID="log-in"
        style={[st.footer, { paddingBottom: Math.max(insets.bottom, S.l) }]}
      >
        <T muted style={st.center} maxFontSizeMultiplier={1.8}>
          {t.welcome.haveAccount}{' '}
          <T v="strong" style={{ color: C.brand }} maxFontSizeMultiplier={1.8}>
            {t.auth.signIn}
          </T>
        </T>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  center: { textAlign: 'center' },
  or: { flexDirection: 'row', alignItems: 'center', gap: S.m },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  footer: {
    minHeight: 44,
    paddingTop: S.l,
    paddingHorizontal: S.xl,
    backgroundColor: C.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
});
