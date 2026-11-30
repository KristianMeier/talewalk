import type { SocialToken } from './api';

const GOOGLE_WEB = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim();
const GOOGLE_IOS = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim();

/** Off until Kristian has made the keys: the buttons are then not shown at all. */
export const APPLE_ENABLED = process.env.EXPO_PUBLIC_APPLE_SIGN_IN === 'true';
export const GOOGLE_ENABLED = APPLE_ENABLED && GOOGLE_WEB !== '' && GOOGLE_IOS !== '';

/** null = the user closed the sheet. Modules are loaded on use only. */
export async function appleToken(): Promise<SocialToken | null> {
  const Apple = require('expo-apple-authentication') as typeof import('expo-apple-authentication');
  try {
    const c = await Apple.signInAsync({
      requestedScopes: [
        Apple.AppleAuthenticationScope.FULL_NAME,
        Apple.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!c.identityToken) throw new Error('no token');
    const firstName = c.fullName?.givenName ?? '';
    const lastName = c.fullName?.familyName ?? '';
    return {
      token: c.identityToken,
      ...(firstName || lastName ? { name: { firstName, lastName } } : {}),
      ...(c.authorizationCode ? { code: c.authorizationCode } : {}),
    };
  } catch (err) {
    if ((err as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw err;
  }
}

export async function googleToken(): Promise<SocialToken | null> {
  const { GoogleSignin, isSuccessResponse } =
    require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: GOOGLE_WEB, iosClientId: GOOGLE_IOS });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  if (!res.data.idToken) throw new Error('no token');
  return { token: res.data.idToken };
}
