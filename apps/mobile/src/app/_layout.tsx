import '@/lib/install-fatal-errors';
import '@/lib/zod-setup';
import { type ErrorBoundaryProps, router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { localeOf, texts } from '@talewalk/shared';
import { Celebrations } from '@/components/celebration';
import { Button, Icon, Skeleton, T } from '@/components/ui';
import { DIAGNOSTICS } from '@/lib/config';
import { AppProvider, useApp } from '@/state/app';
import { C, HEADER, S } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** A screen that throws shows a friendly message and a way on, never the raw error. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const t = texts[localeOf(Intl.DateTimeFormat().resolvedOptions().locale)];
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <View
      style={{ flex: 1, justifyContent: 'center', padding: S.xl, gap: S.l, backgroundColor: C.bg }}
    >
      <T v="title">{t.common.errorTitle}</T>
      <T>{t.common.errorText}</T>
      {DIAGNOSTICS ? <T v="small">{String(error?.message ?? error)}</T> : null}
      <Button label={t.common.retry} onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider>
        <StatusBar style="auto" />
        <Navigator />
        <Celebrations />
      </AppProvider>
    </GestureHandlerRootView>
  );
}

function Navigator() {
  const { status, t, refresh } = useApp();
  useEffect(() => void SplashScreen.hideAsync(), []);
  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 100 }}>
        <Skeleton label={t.common.loading} />
      </View>
    );
  }
  if (status === 'unreachable') {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          padding: S.xl,
          gap: S.l,
          backgroundColor: C.bg,
        }}
      >
        <T v="title">{t.common.errorTitle}</T>
        <T>{t.common.network}</T>
        <Button label={t.common.retry} onPress={() => void refresh()} />
      </View>
    );
  }
  const sheet = (title: string) =>
    ({
      ...HEADER,
      headerLargeTitle: false,
      headerTransparent: false,
      headerStyle: { backgroundColor: C.bg as unknown as string },
      presentation: 'modal',
      headerShown: true,
      title,
      headerLeft: () => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
          hitSlop={12}
          onPress={() => router.back()}
          testID="close"
        >
          <Icon name="xmark" size={20} />
        </Pressable>
      ),
    }) as const;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      {/* First, so it is what remains when a guard closes the current screen. */}
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="email" options={sheet(t.welcome.email)} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'age'}>
        <Stack.Screen name="age" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'onboarding'}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'ready'}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="habit" options={sheet(t.habit.newTitle)} />
        <Stack.Screen name="voice" options={sheet(t.voice.title)} />
        <Stack.Screen name="upgrade-email" options={sheet(t.upgrade.title)} />
        <Stack.Screen name="upgrade" options={sheet(t.upgrade.title)} />
        <Stack.Screen name="companion" options={sheet(t.settings.companion)} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'ready' || status === 'onboarding'}>
        <Stack.Screen name="ideas" options={sheet(t.ideas.title)} />
        <Stack.Screen name="consent" options={sheet('')} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'ready' || status === 'signedOut'}>
        <Stack.Screen name="forgot" options={sheet(t.auth.reset)} />
      </Stack.Protected>
      <Stack.Screen name="privacy" options={sheet(t.privacy.title)} />
    </Stack>
  );
}
