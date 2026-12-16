import { randomBytes } from 'node:crypto';
import { and, eq, lt, sql } from 'drizzle-orm';
import { type Auth, GUEST_DOMAIN } from '../auth.js';
import { type AppDb, rowsOf } from '../db/client.js';
import * as t from '../db/schema.js';
import { decrypt, encrypt } from '../lib/crypto.js';
import { HttpError } from '../lib/http.js';
import { seedUser } from './seed.js';
import type { AppleTokens } from './social.js';

/** A guest has no real email or name; the address ends in .invalid and can never log in. */
export async function createGuest(
  db: AppDb,
  auth: Auth,
): Promise<{ cookies: string[]; userId: string }> {
  const email = `${randomBytes(16).toString('hex')}@${GUEST_DOMAIN}`;
  const { headers, response } = await auth.api.signUpEmail({
    body: { email, name: 'Guest', password: randomBytes(32).toString('base64url') },
    returnHeaders: true,
  });
  await db
    .update(t.users)
    .set({ isGuest: true, ageConfirmedAt: new Date() })
    .where(eq(t.users.id, response.user.id));
  return { cookies: headers.getSetCookie(), userId: response.user.id };
}

/** "demo / demo": a new guest with three weeks of sample data. Everyone gets their own. */
export async function createDemo(
  db: AppDb,
  auth: Auth,
  locale: 'da' | 'en',
): Promise<{ cookies: string[] }> {
  const { cookies, userId } = await createGuest(db, auth);
  await db.update(t.users).set({ locale }).where(eq(t.users.id, userId));
  await seedUser(db, userId, locale === 'da');
  return { cookies };
}

export async function upgradeGuest(
  db: AppDb,
  auth: Auth,
  userId: string,
  guestCookie: string,
  keep: 'guest' | 'account' | undefined,
): Promise<void> {
  const guest = await auth.api.getSession({ headers: new Headers({ cookie: guestCookie }) });
  if (!guest) throw new HttpError(400, 'BAD_REQUEST');
  const res = await db.execute(
    sql`select move_guest(${guest.user.id}, ${userId}, ${keep ?? null}::text) as result`,
  );
  const result = rowsOf<{ result: string }>(res)[0]?.result;
  if (result === 'conflict') throw new HttpError(409, 'CHOOSE_JOURNEY');
  if (result !== 'moved') throw new HttpError(400, 'BAD_REQUEST');
}

/** Native Sign in with Apple: the one-time code becomes a refresh token we can revoke later. */
export async function storeAppleCode(
  db: AppDb,
  apple: AppleTokens | null,
  secret: string,
  userId: string,
  code: string,
): Promise<void> {
  const token = await apple?.exchange(code);
  if (!token) return;
  const tokenEncrypted = encrypt(token, secret);
  await db
    .insert(t.appleTokens)
    .values({ userId, tokenEncrypted })
    .onConflictDoUpdate({ target: t.appleTokens.userId, set: { tokenEncrypted } });
}

/**
 * Revokes the Apple token, then deletes the user row; every table with user data cascades.
 * Deletion never fails because Apple does not answer.
 */
export async function deleteAccount(
  db: AppDb,
  apple: AppleTokens | null,
  secret: string,
  userId: string,
): Promise<void> {
  const [row] = await db.select().from(t.appleTokens).where(eq(t.appleTokens.userId, userId));
  if (row && apple) {
    try {
      await apple.revoke(decrypt(row.tokenEncrypted, secret));
    } catch (err) {
      console.error('Apple revoke failed:', err instanceof Error ? err.name : '');
    }
  }
  const [user] = await db
    .delete(t.users)
    .where(eq(t.users.id, userId))
    .returning({ email: t.users.email });
  if (user) {
    await db
      .delete(t.verifications)
      .where(eq(t.verifications.identifier, `forget-password-otp-${user.email}`));
  }
}

/** Tables that hold a user's data, as they appear in the export. A test checks none is missing. */
export const EXPORT_TABLES = {
  profiles: t.profiles,
  habits: t.habits,
  checkins: t.checkins,
  extras: t.extras,
  day_plans: t.dayPlans,
  seasons: t.seasons,
  game_state: t.gameState,
  badges: t.badges,
  chapters: t.chapters,
  chapter_reports: t.chapterReports,
  ai_requests: t.aiRequests,
} as const;

export async function exportAccount(db: AppDb, userId: string): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {
    format: 'talewalk-export',
    version: 1,
    exportedAt: new Date(),
  };
  const [user] = await db
    .select({
      id: t.users.id,
      name: t.users.name,
      email: t.users.email,
      locale: t.users.locale,
      isGuest: t.users.isGuest,
      ageConfirmedAt: t.users.ageConfirmedAt,
      lastSeenAt: t.users.lastSeenAt,
      createdAt: t.users.createdAt,
    })
    .from(t.users)
    .where(eq(t.users.id, userId));
  out['user'] = user;
  // Columns picked by hand: password hashes, session tokens and Apple tokens are never exported.
  out['accounts'] = await db
    .select({ providerId: t.accounts.providerId, createdAt: t.accounts.createdAt })
    .from(t.accounts)
    .where(eq(t.accounts.userId, userId));
  out['sessions'] = await db
    .select({ createdAt: t.sessions.createdAt, expiresAt: t.sessions.expiresAt })
    .from(t.sessions)
    .where(eq(t.sessions.userId, userId));
  out['apple_tokens'] = await db
    .select({ createdAt: t.appleTokens.createdAt })
    .from(t.appleTokens)
    .where(eq(t.appleTokens.userId, userId));
  for (const [name, table] of Object.entries(EXPORT_TABLES)) {
    out[name] = await db.select().from(table).where(eq(table.userId, userId));
  }
  return out;
}

/** Cron: guests not seen for 180 days, and old counters. */
export async function purge(db: AppDb): Promise<number> {
  const days = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000);
  const gone = await db
    .delete(t.users)
    .where(and(eq(t.users.isGuest, true), lt(t.users.lastSeenAt, days(180))))
    .returning({ id: t.users.id });
  await db.delete(t.rateLimits).where(lt(t.rateLimits.windowStart, days(2)));
  await db.delete(t.verifications).where(lt(t.verifications.expiresAt, days(1)));
  return gone.length;
}
