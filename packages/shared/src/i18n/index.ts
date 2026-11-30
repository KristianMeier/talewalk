import type { Locale } from '../schemas.js';
import { da } from './da.js';
import { en, type Texts } from './en.js';

export type { Texts };
export const texts: Record<Locale, Texts> = { da, en };
/** "da-DK" → Danish, anything else → English. */
export const localeOf = (tag: string | undefined): Locale =>
  /^da\b/i.test(tag ?? '') ? 'da' : 'en';
