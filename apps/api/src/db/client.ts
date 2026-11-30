import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema.js';

export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

let cached: AppDb | undefined;
/** HTTP driver: one round trip per query, no open sockets – suits Vercel Functions. */
export function getDb(): AppDb {
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is not set');
  return (cached ??= drizzle({ client: neon(url), schema }) as unknown as AppDb);
}

/** Rows of a raw query, the same shape from Neon and PGlite. */
export const rowsOf = <T>(result: unknown): T[] => (result as { rows: T[] }).rows;
