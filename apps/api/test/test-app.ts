import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { type HabitInput } from '@talewalk/shared';
import { drizzle } from 'drizzle-orm/pglite';
import type { Express } from 'express';
import request from 'supertest';
import { createApp, type AppDeps } from '../src/app.js';
import { type AuthOptions, createAuth } from '../src/auth.js';
import type { AppDb } from '../src/db/client.js';
import * as schema from '../src/db/schema.js';
import { createMockAi } from '../src/ai/claude.js';
import { AI_LIMITS } from '../src/services/ai.js';
import type { Mailer } from '../src/services/mail.js';

export const ORIGIN = 'http://localhost:3000';
export const SECRET = 'test-secret-for-vitest-only-0123456789';

const dir = fileURLToPath(new URL('../src/db/migrations', import.meta.url));

/** In-memory Postgres with the real migrations. */
export async function createTestDb() {
  const client = new PGlite();
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await client.exec(readFileSync(`${dir}/${file}`, 'utf8'));
  }
  const db = drizzle({ client, schema }) as unknown as AppDb;
  return { db, close: () => client.close() };
}

export type Mail = Parameters<Mailer>[0];

export async function createTestApp(
  opts: { auth?: Partial<AuthOptions>; deps?: Partial<AppDeps> } = {},
) {
  const { db, close } = await createTestDb();
  const mails: Mail[] = [];
  const auth = createAuth(db, {
    baseURL: ORIGIN,
    secret: SECRET,
    social: {},
    mail: async (m) => void mails.push(m),
    limits: false,
    ...opts.auth,
  });
  const app = createApp({
    db: () => db,
    auth: () => auth,
    apple: () => null,
    secret: () => SECRET,
    cronSecret: () => 'cron',
    guestsPerIpPerHour: 1000,
    ai: () => createMockAi(),
    transcribe: () => async () => ({ text: 'I did read ten pages', seconds: 3 }),
    limits: AI_LIMITS,
    ...opts.deps,
  });
  return { app, db, close, mails, auth };
}

let n = 0;
export const PASSWORD = 'correct-horse-1';

export async function signUp(app: Express, extra: object = {}) {
  n += 1;
  const agent = request.agent(app);
  const email = `user${n}@example.com`;
  const res = await agent
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({ name: 'Test', email, password: PASSWORD, ageConfirmed: true, ...extra });
  return { agent, res, email };
}

export async function guest(app: Express) {
  const agent = request.agent(app);
  const res = await agent.post('/api/guest').send({ ageConfirmed: true });
  const cookie = ((res.headers['set-cookie'] ?? []) as unknown as string[])
    .map((c) => c.split(';')[0])
    .join('; ');
  return { agent, res, cookie };
}

export const habit = (over: Partial<HabitInput> = {}): HabitInput => ({
  name: 'Read ten pages',
  cue: 'When I have brushed my teeth',
  size: '10 pages',
  schedule: { type: 'daily' },
  reminderTime: null,
  icon: 'book.fill',
  color: 'teal',
  excludeFromAi: false,
  ...over,
});

export const day = (offset = 0): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Copenhagen' }).format(
    new Date(Date.now() + offset * 86_400_000),
  );
