import {
  ApiErrorBody,
  type Chapter,
  ChaptersResponse,
  type CheckinInput,
  type ExtraInput,
  GameResponse,
  type HabitInput,
  Habit,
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

/** For sign-in: where the new session goes instead of replacing the active one. */
export type Capture = (cookie: string) => void;

export type SocialToken = {
  token: string;
  name?: { firstName?: string; lastName?: string };
  code?: string;
};

/** A file for an upload, in the shape Expo's fetch understands. */
export type FilePart = { name: string; type: string; bytes: () => Promise<Uint8Array> };

export type Deps = {
  baseUrl: string;
  cookie: () => string | null;
  onCookie: (cookie: string) => void | Promise<void>;
  onUnauthorized: () => void;
  /** Changes with every sign-in and sign-out: answers from an earlier session are thrown away. */
  generation: () => number;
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
    opts: { timeout?: number; cookie?: string | null; capture?: Capture | undefined } = {},
  ): Promise<unknown> {
    const own = opts.cookie !== undefined || opts.capture !== undefined;
    const cookie = opts.cookie !== undefined ? opts.cookie : opts.capture ? null : deps.cookie();
    const generation = deps.generation();
    const stale = () => !own && generation !== deps.generation();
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
    if (stale()) throw new ApiError(0, 'STALE');
    if (res.ok) {
      const fresh = sessionCookie(res.headers.get('set-cookie'));
      if (fresh && opts.capture) opts.capture(fresh);
      else if (fresh && !own) await deps.onCookie(fresh);
      const body_ = res.status === 204 ? null : await res.json().catch(() => null);
      if (stale()) throw new ApiError(0, 'STALE');
      return body_;
    }
    const json: unknown = await res.json().catch(() => null);
    if (res.status === 401 && !own && !stale() && !path.startsWith('/auth/')) deps.onUnauthorized();
    const parsed = ApiErrorBody.safeParse(json);
    const auth = (json as { code?: unknown } | null)?.code;
    throw new ApiError(
      res.status,
      parsed.success ? parsed.data.error.code : typeof auth === 'string' ? auth : 'INTERNAL_ERROR',
    );
  }

  const chapters = async (method: string, path: string, timeout?: number): Promise<Chapter[]> =>
    ChaptersResponse.parse(
      await request(method, path, method === 'POST' ? {} : undefined, timeout ? { timeout } : {}),
    ).chapters;

  return {
    demo: (locale: 'da' | 'en') =>
      request('POST', '/demo', { username: 'demo', password: 'demo', ageConfirmed: true, locale }),
    guest: () => request('POST', '/guest', { ageConfirmed: true }),
    signUp: (b: { email: string; password: string; name: string }, capture?: Capture) =>
      request('POST', '/auth/sign-up/email', { ...b, ageConfirmed: true }, { capture }),
    signIn: (b: { email: string; password: string }, capture?: Capture) =>
      request('POST', '/auth/sign-in/email', b, { capture }),
    signInSocial: (provider: 'apple' | 'google', t: SocialToken, capture?: Capture) =>
      request(
        'POST',
        '/auth/sign-in/social',
        { provider, idToken: { token: t.token, ...(t.name ? { user: { name: t.name } } : {}) } },
        { capture },
      ),
    sendAppleCode: (code: string, cookie?: string) =>
      request('POST', '/me/apple-code', { code }, cookie ? { cookie } : {}),
    requestReset: (email: string) =>
      request('POST', '/auth/email-otp/request-password-reset', { email }),
    resetPassword: (b: { email: string; otp: string; password: string }) =>
      request('POST', '/auth/email-otp/reset-password', b),
    signOut: () => request('POST', '/auth/sign-out', {}),
    confirmAge: (cookie?: string) =>
      request('POST', '/me/age', { ageConfirmed: true }, cookie ? { cookie } : {}),
    /** As the account: moves the guest's journey to it. */
    upgrade: (account: string, guestCookie: string, keep?: 'guest' | 'account') =>
      request(
        'POST',
        '/guest/upgrade',
        { guestCookie, ...(keep ? { keep } : {}) },
        { cookie: account },
      ),
    /** Is this session still alive? Used when the answer to a move got lost. */
    alive: async (cookie: string): Promise<boolean> => {
      try {
        await request('GET', '/profile', undefined, { cookie });
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return false;
        throw err;
      }
    },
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
    addExtra: async (b: ExtraInput) => GameResponse.parse(await request('POST', '/extras', b)),
    removeExtra: async (id: string) => GameResponse.parse(await request('DELETE', `/extras/${id}`)),
    createHabit: async (b: HabitInput & { id?: string }) =>
      Habit.parse(await request('POST', '/habits', b)),
    updateHabit: async (id: string, b: Partial<HabitInput>) =>
      Habit.parse(await request('PATCH', `/habits/${id}`, b)),
    deleteHabit: (id: string) => request('DELETE', `/habits/${id}`),
    /** `part` is read into memory first: an unreadable file must not look like a lost connection. */
    voice: async (part: FilePart) => {
      const bytes = await part.bytes();
      const form = new FormData();
      // Expo's fetch takes parts with bytes(); React Native's { uri } parts make it throw.
      form.append('audio', { ...part, bytes: async () => bytes } as unknown as Blob);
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
