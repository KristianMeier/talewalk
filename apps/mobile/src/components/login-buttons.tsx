import { Canvas, Group, Path } from '@shopify/react-native-skia';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Pressable, Text, useColorScheme } from 'react-native';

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
        <GoogleButton label={t.welcome.google} dark={dark} onPress={() => void run('google')} />
      ) : null}
    </>
  );
}

/** Google's own "G", from its sign-in branding guidelines (48 x 48). */
const G = [
  [
    '#EA4335',
    'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z',
  ],
  [
    '#4285F4',
    'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z',
  ],
  [
    '#FBBC05',
    'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z',
  ],
  [
    '#34A853',
    'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z',
  ],
] as const;

/** Google's light or dark button (logo, border and colours as its guidelines say), as tall as Apple's. */
function GoogleButton(p: { label: string; dark: boolean; onPress: () => void }) {
  const look = p.dark
    ? { backgroundColor: '#131314', borderColor: '#8E918F', color: '#E3E3E3' }
    : { backgroundColor: '#FFFFFF', borderColor: '#747775', color: '#1F1F1F' };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      onPress={p.onPress}
      testID="google"
      style={({ pressed }) => ({
        minHeight: 50,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: look.borderColor,
        backgroundColor: look.backgroundColor,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        paddingHorizontal: 16,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Canvas style={{ width: 20, height: 20 }} accessibilityElementsHidden>
        <Group transform={[{ scale: 20 / 48 }]}>
          {G.map(([color, d]) => (
            <Path key={color} path={d} color={color} />
          ))}
        </Group>
      </Canvas>
      <Text style={{ fontSize: 19, fontWeight: '500', color: look.color, flexShrink: 1 }}>
        {p.label}
      </Text>
    </Pressable>
  );
}
