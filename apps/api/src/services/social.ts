import { createPrivateKey, sign } from 'node:crypto';
import type { AppleOptions, GoogleOptions } from 'better-auth/social-providers';

/** The bundle id: native Apple ID tokens carry it as audience. */
export const APP_ID = 'app.talewalk';

type Env = Record<string, string | undefined>;
const value = (env: Env, name: string) => env[name]?.trim() || undefined;

export type AppleKey = { teamId: string; keyId: string; privateKey: string };

export function appleKeyFromEnv(env: Env = process.env): AppleKey | null {
  const teamId = value(env, 'APPLE_TEAM_ID');
  const keyId = value(env, 'APPLE_KEY_ID');
  const privateKey = value(env, 'APPLE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
  return teamId && keyId && privateKey ? { teamId, keyId, privateKey } : null;
}

/** ES256 JWT, https://developer.apple.com/documentation/accountorganizationaldatasharing/creating-a-client-secret */
export function appleClientSecret(key: AppleKey, now = new Date()): string {
  const iat = Math.floor(now.getTime() / 1000);
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const input = `${enc({ alg: 'ES256', kid: key.keyId, typ: 'JWT' })}.${enc({
    iss: key.teamId,
    iat,
    exp: iat + 3600,
    aud: 'https://appleid.apple.com',
    sub: APP_ID,
  })}`;
  const signature = sign('sha256', Buffer.from(input), {
    key: createPrivateKey(key.privateKey),
    dsaEncoding: 'ieee-p1363',
  });
  return `${input}.${signature.toString('base64url')}`;
}

/** Apple's token endpoints, injected so tests never call Apple. */
export type AppleTokens = {
  exchange(code: string): Promise<string | null>;
  revoke(refreshToken: string): Promise<void>;
};

export function appleTokensFromEnv(
  env: Env = process.env,
  doFetch: typeof fetch = fetch,
): AppleTokens | null {
  const key = appleKeyFromEnv(env);
  if (!key) return null;
  const post = (path: string, body: Record<string, string>) =>
    doFetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: APP_ID,
        client_secret: appleClientSecret(key),
        ...body,
      }).toString(),
      signal: AbortSignal.timeout(8000),
    });
  return {
    async exchange(code) {
      const res = await post('token', { grant_type: 'authorization_code', code });
      if (!res.ok) return null;
      const json = (await res.json()) as { refresh_token?: unknown };
      return typeof json.refresh_token === 'string' ? json.refresh_token : null;
    },
    async revoke(token) {
      const res = await post('revoke', { token, token_type_hint: 'refresh_token' });
      if (!res.ok) throw new Error(`Apple revoke: ${res.status}`);
    },
  };
}

export type SocialProviders = { apple?: AppleOptions; google?: GoogleOptions };

/** A provider exists only when its keys do. Apple needs the .p8, or deletion could not revoke. */
export function socialFromEnv(env: Env = process.env): SocialProviders {
  const out: SocialProviders = {};
  if (appleKeyFromEnv(env)) {
    out.apple = { clientId: APP_ID, clientSecret: 'unused-native-only', audience: [APP_ID] };
  }
  const web = value(env, 'GOOGLE_CLIENT_ID');
  const secret = value(env, 'GOOGLE_CLIENT_SECRET');
  const ios = value(env, 'GOOGLE_IOS_CLIENT_ID');
  if (web && secret) out.google = { clientId: ios ? [web, ios] : web, clientSecret: secret };
  return out;
}

export const fallbackName = (name: string | null | undefined, email: string): string =>
  name?.trim() || email.split('@')[0]?.trim() || 'Traveller';
