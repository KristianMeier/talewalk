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

const secure = (key: string) => ({
  async get(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  set: (value: string) => SecureStore.setItemAsync(key, value),
  async clear(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Already gone.
    }
  },
});

/** The session cookie lives in the Keychain. */
export const sessionStore = secure('talewalk.session');
/** The account a guest is moving to. The guest stays the active session until the move is done. */
export const pendingStore = secure('talewalk.pending');
