import { File, Paths } from 'expo-file-system';

const file = () => new File(Paths.cache, 'talewalk-export.json');

export function writeExport(json: string): string {
  const f = file();
  if (!f.exists) f.create();
  f.write(json);
  return f.uri;
}

/** The export is everything we know, so it is gone as soon as it has been shared. */
export function removeExport(): void {
  try {
    const f = file();
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}

/** A client-made id makes creating a habit safe to repeat. Uniqueness only, not a secret. */
export const uuid = (): string =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
