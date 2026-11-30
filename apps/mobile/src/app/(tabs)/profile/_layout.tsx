import { router, Stack } from 'expo-router';
import { barButton } from '@/components/bar-button';
import { useApp } from '@/state/app';
import { HEADER } from '@/theme';

export default function Layout() {
  const { t } = useApp();
  return (
    <Stack screenOptions={HEADER}>
      <Stack.Screen
        name="index"
        options={{
          title: t.tabs.profile,
          unstable_headerRightItems: barButton(t.profile.settings, 'gearshape', () =>
            router.push('/profile/settings'),
          ),
        }}
      />
      <Stack.Screen
        name="settings"
        options={{ title: t.settings.title, headerLargeTitle: false }}
      />
    </Stack>
  );
}
