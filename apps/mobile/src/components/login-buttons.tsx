import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { Button } from '@/components/ui';
import { APPLE_ENABLED, appleToken, GOOGLE_ENABLED, googleToken } from '@/lib/social';
import { useApp } from '@/state/app';
import type { SocialToken } from '@/lib/api';

/** Apple (the system's own button, first) and Google. Nothing is shown until the server has keys. */
export function LoginButtons(p: {
  onToken: (provider: 'apple' | 'google', token: SocialToken) => void;
  onError: () => void;
  ready: () => Promise<boolean>;
}) {
  const { api, t } = useApp();
  const dark = useColorScheme() === 'dark';
  const [on, setOn] = useState({ apple: false, google: false });
  useEffect(() => {
    if (!APPLE_ENABLED) return;
    api.providers().then(setOn, () => undefined);
  }, [api]);
  const run = async (provider: 'apple' | 'google') => {
    if (!(await p.ready())) return;
    try {
      const token = await (provider === 'apple' ? appleToken() : googleToken());
      if (token) p.onToken(provider, token);
    } catch {
      p.onError();
    }
  };
  if (!on.apple) return null;
  return (
    <>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={
          dark
            ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
            : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
        }
        cornerRadius={14}
        style={{ height: 50 }}
        onPress={() => void run('apple')}
      />
      {GOOGLE_ENABLED && on.google ? (
        <Button label={t.welcome.google} kind="tinted" onPress={() => void run('google')} />
      ) : null}
    </>
  );
}
