import { Stack } from 'expo-router';
import { useApp } from '@/state/app';
import { HEADER } from '@/theme';

export default function Layout() {
  const { t } = useApp();
  return (
    <Stack screenOptions={HEADER}>
      <Stack.Screen name="index" options={{ title: t.tabs.journey }} />
      <Stack.Screen name="chapter" options={{ title: '', headerLargeTitle: false }} />
    </Stack>
  );
}
