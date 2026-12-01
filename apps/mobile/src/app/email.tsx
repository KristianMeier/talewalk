import { useLocalSearchParams } from 'expo-router';
import { EmailForm } from '@/components/email-form';

export default function Email() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return <EmailForm upgrade={false} signIn={mode === 'in'} />;
}
