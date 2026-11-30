import { Redirect } from 'expo-router';
import { useApp } from '@/state/app';

/** The one place every start, sign-in and sign-out goes through, so nobody lands on a dead end. */
export default function Start() {
  const { status } = useApp();
  switch (status) {
    case 'ready':
      return <Redirect href="/today" />;
    case 'onboarding':
      return <Redirect href="/onboarding" />;
    case 'age':
      return <Redirect href="/age" />;
    default:
      return <Redirect href="/welcome" />;
  }
}
