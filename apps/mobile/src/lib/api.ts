import {
  ApiErrorBody,
  type Chapter,
  ChaptersResponse,
  type CheckinInput,
  GameResponse,
  type HabitInput,
  Habit,
  IdeasResponse,
  Profile,
  type ProfileInput,
  ProfileResponse,
  VoiceResponse,
} from '@talewalk/shared';
import * as z from 'zod/mini';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** Better Auth's session cookie out of a Set-Cookie header ("__Secure-" on https). */
export function sessionCookie(header: string | null): string | null {
  const m = /((?:__Secure-)?better-auth\.session_token)=([^;,\s]+)/.exec(header ?? '');
  return m && m[2] ? `${m[1]}=${m[2]}` : null;
}

export type SocialToken = {
  token: string;
  name?: { firstName?: string; lastName?: string };
  code?: string;
};

export type Deps = {
  baseUrl: string;
  cookie: () => string | null;
  onCookie: (cookie: string) => void | Promise<void>;
  onUnauthorized: () => void;
  fetch?: typeof fetch;
};

const TIMEOUT_MS = 20_000;
const AI_TIMEOUT_MS = 45_000;

/** Every answer is checked with the shared schemas. Status 0 = no connection. */
export function createApi(deps: Deps) {
  async function request(
    method: string,
    path: string,
    body?: unknown,
    opts: { timeout?: number; cookie?: string | null } = {},
  ): Promise<unknown> {
    const cookie = opts.cookie === undefined ? deps.cookie() : opts.cookie;
    const form = body instanceof FormData;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeout ?? TIMEOUT_MS);
    let res: Response;
    try {
      res = await (deps.fetch ?? fetch)(`${deps.baseUrl}/api${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          'expo-origin': 'talewalk://',
          ...(cookie ? { Cookie: cookie } : {}),
          ...(body !== undefined && !form ? { 'Content-Type': 'application/json' } : {}),
        },
        // The cookie is set by hand and kept in the Keychain, never in the shared cookie jar.
        credentials: 'omit',
        ...(body === undefined ? {} : { body: form ? (body as FormData) : JSON.stringify(body) }),
        signal: controller.signal,
      });
    } catch {
      throw new ApiError(0, 'NETWORK');
    } finally {
      clearTimeout(timer);
    }
    if (res.ok) {
      const fresh = sessionCookie(res.headers.get('set-cookie'));
      if (fresh && opts.cookie === undefined) await deps.onCookie(fresh);
      return res.status === 204 ? null : await res.json().catch(() => null);
    }
    const json: unknown = await res.json().catch(() => null);
    if (res.status === 401 && !path.startsWith('/auth/')) deps.onUnauthorized();
    const own = ApiErrorBody.safeParse(json);
    const auth = (json as { code?: unknown } | null)?.code;
    throw new ApiError(
      res.status,
      own.success ? own.data.error.code : typeof auth === 'string' ? auth : 'INTERNAL_ERROR',
    );
  }

  const chapters = async (method: string, path: string, timeout?: number): Promise<Chapter[]> =>
    ChaptersResponse.parse(
      await request(method, path, method === 'POST' ? {} : undefined, timeout ? { timeout } : {}),
    ).chapters;

  return {
    guest: () => request('POST', '/guest', { ageConfirmed: true }),
    signUp: (b: { email: string; password: string; name: string }) =>
      request('POST', '/auth/sign-up/email', { ...b, ageConfirmed: true }),
    signIn: (b: { email: string; password: string }) => request('POST', '/auth/sign-in/email', b),
    signInSocial: (provider: 'apple' | 'google', t: SocialToken) =>
      request('POST', '/auth/sign-in/social', {
        provider,
        idToken: { token: t.token, ...(t.name ? { user: { name: t.name } } : {}) },
      }),
    sendAppleCode: (code: string) => request('POST', '/me/apple-code', { code }),
    requestReset: (email: string) =>
      request('POST', '/auth/email-otp/request-password-reset', { email }),
    resetPassword: (b: { email: string; otp: string; password: string }) =>
      request('POST', '/auth/email-otp/reset-password', b),
    signOut: () => request('POST', '/auth/sign-out', {}),
    confirmAge: () => request('POST', '/me/age', { ageConfirmed: true }),
    upgrade: (guestCookie: string, keep?: 'guest' | 'account') =>
      request('POST', '/guest/upgrade', { guestCookie, ...(keep ? { keep } : {}) }),
    /** Signs a session out on the server without touching the stored one. */
    signOutCookie: (cookie: string) => request('POST', '/auth/sign-out', {}, { cookie }),
    providers: async () =>
      z
        .object({ apple: z.boolean(), google: z.boolean() })
        .parse(await request('GET', '/auth-providers')),
    profile: async () => ProfileResponse.parse(await request('GET', '/profile')),
    saveProfile: async (b: ProfileInput) =>
      z.object({ profile: Profile }).parse(await request('PUT', '/profile', b)).profile,
    game: async () => GameResponse.parse(await request('GET', '/game')),
    checkIn: async (b: CheckinInput) => GameResponse.parse(await request('POST', '/checkins', b)),
    undo: async (id: string) => GameResponse.parse(await request('DELETE', `/checkins/${id}`)),
    createHabit: async (b: HabitInput) => Habit.parse(await request('POST', '/habits', b)),
    updateHabit: async (id: string, b: Partial<HabitInput>) =>
      Habit.parse(await request('PATCH', `/habits/${id}`, b)),
    deleteHabit: (id: string) => request('DELETE', `/habits/${id}`),
    ideas: async (goal: string) =>
      IdeasResponse.parse(
        await request('POST', '/ai/habit-ideas', { goal }, { timeout: AI_TIMEOUT_MS }),
      ),
    voice: async (uri: string) => {
      const form = new FormData();
      // React Native's file part; not in the DOM types.
      form.append('audio', { uri, name: 'audio.m4a', type: 'audio/mp4' } as unknown as Blob);
      return VoiceResponse.parse(
        await request('POST', '/ai/voice-checkin', form, { timeout: AI_TIMEOUT_MS }),
      );
    },
    chapters: () => chapters('GET', '/chapters'),
    currentChapter: () => chapters('POST', '/chapters/current', AI_TIMEOUT_MS),
    hideChapter: (id: string) => request('POST', `/chapters/${id}/hide`, {}),
    reportChapter: (id: string, reason: string) =>
      request('POST', `/chapters/${id}/report`, { reason }),
    exportData: async () => JSON.stringify(await request('GET', '/me/export'), null, 2),
    deleteAccount: () => request('DELETE', '/me'),
  };
}

export type Api = ReturnType<typeof createApi>;
