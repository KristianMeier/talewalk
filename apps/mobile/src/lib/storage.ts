import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

/** Small JSON files in the app's own folder. A broken or missing file is simply "nothing". */
const file = (name: string) => new File(Paths.document, `talewalk-${name}.json`);

export function readJson<T>(name: string): T | null {
  try {
    const f = file(name);
    return f.exists ? (JSON.parse(f.textSync()) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(name: string, value: unknown): void {
  try {
    const f = file(name);
    if (!f.exists) f.create();
    f.write(JSON.stringify(value));
  } catch {
    // The cache is a convenience; the server has the truth.
  }
}

export function removeJson(name: string): void {
  try {
    const f = file(name);
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}

const SESSION = 'talewalk.session';

/** The session cookie lives in the Keychain. */
export const sessionStore = {
  async get(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(SESSION);
    } catch {
      return null;
    }
  },
  set: (cookie: string) => SecureStore.setItemAsync(SESSION, cookie),
  async clear(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(SESSION);
    } catch {
      // Already gone.
    }
  },
};
