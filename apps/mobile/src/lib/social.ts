import type { SocialToken } from './api';

/** Off until Kristian has made the keys: the button is then not shown at all. */
export const APPLE_ENABLED = process.env.EXPO_PUBLIC_APPLE_SIGN_IN === 'true';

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
