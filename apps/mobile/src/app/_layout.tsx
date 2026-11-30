import '@/lib/install-fatal-errors';
import '@/lib/zod-setup';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
