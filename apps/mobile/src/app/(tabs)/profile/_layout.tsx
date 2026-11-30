import { router, Stack } from 'expo-router';
import { Pressable } from 'react-native';
import { Icon } from '@/components/ui';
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
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.profile.settings}
              hitSlop={12}
              onPress={() => router.push('/profile/settings')}
              testID="settings"
            >
              <Icon name="gearshape" size={24} />
            </Pressable>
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
