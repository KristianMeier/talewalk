import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { APPLE_ENABLED, appleToken } from '@/lib/social';
import { useApp } from '@/state/app';
import type { SocialToken } from '@/lib/api';

/** Sign in with Apple (the system's own button). Nothing is shown until the server has keys. */
export function LoginButtons(p: {
  onToken: (provider: 'apple', token: SocialToken) => void;
  onError: () => void;
  ready: () => Promise<boolean>;
}) {
  const { api } = useApp();
  const dark = useColorScheme() === 'dark';
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!APPLE_ENABLED) return;
    api.providers().then(
      (p) => setOn(p.apple),
      () => undefined,
    );
  }, [api]);
  const run = async () => {
    if (!(await p.ready())) return;
    try {
      const token = await appleToken();
      if (token) p.onToken('apple', token);
    } catch {
      p.onError();
    }
  };
  if (!on) return null;
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        dark
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={14}
      style={{ height: 50 }}
      onPress={() => void run()}
    />
  );
}
