/**
 * EXPO_PUBLIC_ values are inlined into the bundle and are public: never a secret here.
 * Names must be written out literally, or Expo cannot inline them.
 */
export const PRODUCTION_API_URL = 'https://talewalk-api.vercel.app';

export function resolveApiUrl(value: string | undefined): string {
  return ((value ?? '').trim() || PRODUCTION_API_URL).replace(/\/+$/, '');
}

export const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL);

/** Simulator and internal builds show the error text; the store build a friendly message. */
export const DIAGNOSTICS = process.env.EXPO_PUBLIC_DIAGNOSTICS === '1';
/** ios-smoke.yml only: throws on start to prove that a fatal error can be read. */
export const TEST_CRASH = process.env.EXPO_PUBLIC_TEST_CRASH === '1';
