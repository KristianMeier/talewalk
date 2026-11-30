import { sql } from 'drizzle-orm';
import { type AppDb, rowsOf } from '../db/client.js';
import { hashKey } from '../lib/crypto.js';

/** True when this hit is within the limit. Counted in the database (serverless). */
export async function allow(
  db: AppDb,
  secret: string,
  what: string,
  who: string,
  seconds: number,
  max: number,
): Promise<boolean> {
  const key = `${what}:${hashKey(who, secret)}`;
  const res = await db.execute(sql`select hit_rate_limit(${key}, ${seconds}, ${max}) as ok`);
  return rowsOf<{ ok: boolean }>(res)[0]?.ok === true;
}
