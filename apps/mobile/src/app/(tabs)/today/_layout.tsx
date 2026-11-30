import { Stack } from 'expo-router';
import { HEADER } from '@/theme';

export default function Layout() {
  return <Stack screenOptions={HEADER} />;
}
