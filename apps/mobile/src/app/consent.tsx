import { useLocalSearchParams } from 'expo-router';
import { Consent } from '@/components/consent';

export default function ConsentScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return <Consent kind={kind === 'voice' ? 'voice' : 'ai'} />;
}
