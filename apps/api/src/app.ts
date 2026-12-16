import { timingSafeEqual } from 'node:crypto';
import {
  CheckinInput,
  ExtraInput,
  DemoInput,
  GuestInput,
  NewHabit,
  HabitPatch,
  type Profile,
  ProfileInput,
  UpgradeInput,
} from '@talewalk/shared';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { eq, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import express, { type Express, type RequestHandler } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import * as z from 'zod/mini';
import { AUDIO_MIME, audioDurationSeconds, detectAudioKind } from './ai/audio.js';
import { type Ai, aiFromEnv } from './ai/claude.js';
import { type Transcriber, transcriberFromEnv } from './ai/scribe.js';
import {
  AI_LIMITS,
  type AiContext,
  type AiLimits,
  ensureChapter,
  habitIdeas,
  hideChapter,
  listChapters,
  reportChapter,
  voiceCheckin,
} from './services/ai.js';
import { AUDIO_MAX_BYTES, AUDIO_MAX_SECONDS, IdeasInput, ReportInput } from '@talewalk/shared';
import type { Request, Response } from 'express';
import { type Auth, createAuth } from './auth.js';
import { type AppDb, getDb } from './db/client.js';
import * as t from './db/schema.js';
import { authed, HttpError, idParam, ipOf, notFound, onError, parseBody } from './lib/http.js';
import {
  createDemo,
  createGuest,
  deleteAccount,
  exportAccount,
  purge,
  storeAppleCode,
  upgradeGuest,
} from './services/account.js';
import {
  activeHabits,
  addExtra,
  checkIn,
  createHabit,
  deleteHabit,
  loadGame,
  toHabit,
  removeExtra,
  undoCheckIn,
  updateHabit,
} from './services/game.js';
import { mailerFromEnv } from './services/mail.js';
import { allow } from './services/rate-limit.js';
import { type AppleTokens, appleTokensFromEnv, socialFromEnv } from './services/social.js';

export type AppDeps = {
  db: () => AppDb;
  auth: () => Auth;
  apple: () => AppleTokens | null;
  secret: () => string;
  cronSecret: () => string | undefined;
  guestsPerIpPerHour: number;
  ai: () => Ai;
  transcribe: () => Transcriber;
  limits: AiLimits;
};

function lazy<T>(make: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= make());
}

export function defaultDeps(): AppDeps {
  const secret = () => {
    const s = process.env['AUTH_SECRET'];
    if (!s) throw new Error('AUTH_SECRET is not set');
    return s;
  };
  return {
    db: getDb,
    auth: lazy(() =>
      createAuth(getDb(), {
        baseURL: process.env['APP_URL'] ?? 'http://localhost:3000',
        secret: secret(),
        social: socialFromEnv(),
        mail: mailerFromEnv(),
      }),
    ),
    apple: lazy(() => appleTokensFromEnv()),
    secret,
    cronSecret: () => process.env['CRON_SECRET'],
    guestsPerIpPerHour: 10,
    ai: lazy(() => aiFromEnv()),
    transcribe: lazy(() => transcriberFromEnv()),
    limits: AI_LIMITS,
  };
}

const profileOf = (p: typeof t.profiles.$inferSelect, locale: string): Profile => ({
  characterType: p.characterType as Profile['characterType'],
  characterName: p.characterName,
  characterColor: p.characterColor as Profile['characterColor'],
  aiConsent: p.aiConsentAt !== null,
  voiceConsent: p.voiceConsentAt !== null,
  remindersEnabled: p.remindersEnabled,
  theme: p.theme as Profile['theme'],
  timezone: p.timezone,
  locale: locale as Profile['locale'],
});

export function createApp(deps: AppDeps = defaultDeps()): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());

  // Before express.json(): Better Auth reads the raw body itself.
  const authHandler = lazy(() => toNodeHandler(deps.auth()));
  app.all('/api/auth/*splat', async (req, res) => {
    try {
      await authHandler()(req, res);
    } catch (err) {
      console.error('Auth error:', err instanceof Error ? err.name : typeof err);
      if (!res.headersSent) res.status(500).json({ error: { code: 'INTERNAL_ERROR' } });
    }
  });

  app.use(express.json({ limit: '100kb' }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  const requireUser =
    (needAge: boolean): RequestHandler =>
    async (req, res, next) => {
      const session = await deps.auth().api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session) throw new HttpError(401, 'UNAUTHORIZED');
      const user = session.user;
      if (needAge && !user.ageConfirmedAt) throw new HttpError(403, 'AGE_REQUIRED');
      res.locals['user'] = { userId: user.id, isGuest: user.isGuest === true, email: user.email };
      next();
    };
  const user = requireUser(true);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'talewalk', commit: process.env['VERCEL_GIT_COMMIT_SHA'] ?? null });
  });
  app.get('/api/auth-providers', (_req, res) => {
    const social = deps.auth().options.socialProviders;
    // google stays false so builds 8 and 9 hide their Google button.
    res.json({ apple: !!social?.apple, google: false });
  });

  app.post('/api/guest', async (req, res) => {
    parseBody(GuestInput, req);
    if (
      !(await allow(deps.db(), deps.secret(), 'guest-ip', ipOf(req), 3600, deps.guestsPerIpPerHour))
    ) {
      throw new HttpError(429, 'RATE_LIMITED');
    }
    const { cookies } = await createGuest(deps.db(), deps.auth());
    res.append('Set-Cookie', cookies);
    res.status(201).json({ ok: true });
  });
  app.post('/api/demo', async (req, res) => {
    const { locale } = parseBody(DemoInput, req);
    // The same limit as guests: a demo is one.
    if (
      !(await allow(deps.db(), deps.secret(), 'guest-ip', ipOf(req), 3600, deps.guestsPerIpPerHour))
    ) {
      throw new HttpError(429, 'RATE_LIMITED');
    }
    const { cookies } = await createDemo(deps.db(), deps.auth(), locale);
    res.append('Set-Cookie', cookies);
    res.status(201).json({ ok: true });
  });
  app.post('/api/guest/upgrade', requireUser(true), async (req, res) => {
    const body = parseBody(UpgradeInput, req);
    await upgradeGuest(deps.db(), deps.auth(), authed(res).userId, body.guestCookie, body.keep);
    res.json({ ok: true });
  });

  const me = express.Router();
  me.use(requireUser(false));
  me.post('/age', async (req, res) => {
    parseBody(GuestInput, req);
    await deps
      .db()
      .update(t.users)
      .set({ ageConfirmedAt: new Date() })
      .where(eq(t.users.id, authed(res).userId));
    res.json({ ok: true });
  });
  me.post('/apple-code', async (req, res) => {
    const { code } = parseBody(z.object({ code: z.string().check(z.maxLength(2000)) }), req);
    await storeAppleCode(deps.db(), deps.apple(), deps.secret(), authed(res).userId, code);
    res.json({ ok: true });
  });
  me.get('/export', async (_req, res) => {
    res.json(await exportAccount(deps.db(), authed(res).userId));
  });
  me.delete('/', async (_req, res) => {
    await deleteAccount(deps.db(), deps.apple(), deps.secret(), authed(res).userId);
    res.status(204).end();
  });
  app.use('/api/me', me);

  app.get('/api/profile', requireUser(false), async (_req, res) => {
    const { userId, isGuest, email } = authed(res);
    const db = deps.db();
    const [[u], [p]] = await Promise.all([
      db.select().from(t.users).where(eq(t.users.id, userId)),
      db.select().from(t.profiles).where(eq(t.profiles.userId, userId)),
      db.update(t.users).set({ lastSeenAt: new Date() }).where(eq(t.users.id, userId)),
    ]);
    res.json({
      profile: p && u ? profileOf(p, u.locale) : null,
      user: { email: isGuest ? null : email, isGuest, ageConfirmed: !!u?.ageConfirmedAt },
    });
  });
  app.put('/api/profile', user, async (req, res) => {
    const { userId } = authed(res);
    const db = deps.db();
    const { locale, aiConsent, voiceConsent, ...fields } = parseBody(ProfileInput, req);
    if (locale) await db.update(t.users).set({ locale }).where(eq(t.users.id, userId));
    // Consent keeps its first timestamp; withdrawing clears it.
    const consent = (column: AnyPgColumn, on: boolean | undefined) =>
      on === undefined ? undefined : on ? sql`coalesce(${column}, now())` : null;
    const set = Object.fromEntries(
      Object.entries({
        ...fields,
        aiConsentAt: consent(t.profiles.aiConsentAt, aiConsent),
        voiceConsentAt: consent(t.profiles.voiceConsentAt, voiceConsent),
      }).filter(([, v]) => v !== undefined),
    );
    const now = new Date();
    await db
      .insert(t.profiles)
      .values({
        userId,
        characterType: fields.characterType ?? 'fox',
        characterName: fields.characterName ?? 'Rav',
        characterColor: fields.characterColor ?? 'amber',
        aiConsentAt: aiConsent ? now : null,
        voiceConsentAt: voiceConsent ? now : null,
        ...(fields.remindersEnabled === undefined
          ? {}
          : { remindersEnabled: fields.remindersEnabled }),
        ...(fields.theme ? { theme: fields.theme } : {}),
        ...(fields.timezone ? { timezone: fields.timezone } : {}),
      })
      .onConflictDoNothing();
    if (Object.keys(set).length) {
      await db.update(t.profiles).set(set).where(eq(t.profiles.userId, userId));
    }
    const [[u], [p]] = await Promise.all([
      db.select().from(t.users).where(eq(t.users.id, userId)),
      db.select().from(t.profiles).where(eq(t.profiles.userId, userId)),
    ]);
    if (!u || !p) throw new HttpError(404, 'NOT_FOUND');
    res.json({ profile: profileOf(p, u.locale) });
  });

  app.get('/api/habits', user, async (_req, res) => {
    res.json({ habits: (await activeHabits(deps.db(), authed(res).userId)).map(toHabit) });
  });
  app.post('/api/habits', user, async (req, res) => {
    res
      .status(201)
      .json(await createHabit(deps.db(), authed(res).userId, parseBody(NewHabit, req)));
  });
  app.patch('/api/habits/:id', user, async (req, res) => {
    const patch = parseBody(HabitPatch, req);
    res.json(await updateHabit(deps.db(), authed(res).userId, idParam(req), patch));
  });
  app.delete('/api/habits/:id', user, async (req, res) => {
    await deleteHabit(deps.db(), authed(res).userId, idParam(req));
    res.status(204).end();
  });

  app.get('/api/game', user, async (_req, res) => {
    res.json(await loadGame(deps.db(), authed(res).userId));
  });
  app.post('/api/checkins', user, async (req, res) => {
    await checkIn(deps.db(), authed(res).userId, parseBody(CheckinInput, req));
    res.json(await loadGame(deps.db(), authed(res).userId));
  });
  app.delete('/api/checkins/:id', user, async (req, res) => {
    await undoCheckIn(deps.db(), authed(res).userId, idParam(req));
    res.json(await loadGame(deps.db(), authed(res).userId));
  });
  app.post('/api/extras', user, async (req, res) => {
    await addExtra(deps.db(), authed(res).userId, parseBody(ExtraInput, req));
    res.json(await loadGame(deps.db(), authed(res).userId));
  });
  app.delete('/api/extras/:id', user, async (req, res) => {
    await removeExtra(deps.db(), authed(res).userId, idParam(req));
    res.json(await loadGame(deps.db(), authed(res).userId));
  });

  const aiContext = (req: Request, res: Response): AiContext => ({
    db: deps.db(),
    ai: deps.ai(),
    transcribe: deps.transcribe(),
    user: authed(res),
    ip: ipOf(req),
    secret: deps.secret(),
    limits: deps.limits,
  });
  app.post('/api/ai/habit-ideas', user, async (req, res) => {
    res.json(await habitIdeas(aiContext(req, res), parseBody(IdeasInput, req).goal));
  });
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: AUDIO_MAX_BYTES, files: 1, fields: 0 },
  });
  app.post('/api/ai/voice-checkin', user, upload.single('audio'), async (req, res) => {
    const buffer = req.file?.buffer;
    const kind = buffer ? detectAudioKind(buffer) : null;
    if (!buffer || !kind) throw new HttpError(415, 'AUDIO_INVALID');
    const seconds = audioDurationSeconds(buffer, kind);
    if (seconds !== null && seconds > AUDIO_MAX_SECONDS + 2)
      throw new HttpError(413, 'AUDIO_TOO_LONG');
    res.json(
      await voiceCheckin(aiContext(req, res), {
        buffer,
        mimeType: AUDIO_MIME[kind],
        filename: 'audio',
      }),
    );
  });
  app.get('/api/chapters', user, async (_req, res) => {
    res.json({ chapters: await listChapters(deps.db(), authed(res).userId) });
  });
  app.post('/api/chapters/current', user, async (req, res) => {
    await ensureChapter(aiContext(req, res));
    res.json({ chapters: await listChapters(deps.db(), authed(res).userId) });
  });
  app.post('/api/chapters/:id/hide', user, async (req, res) => {
    await hideChapter(deps.db(), authed(res).userId, idParam(req));
    res.status(204).end();
  });
  app.post('/api/chapters/:id/report', user, async (req, res) => {
    await reportChapter(
      deps.db(),
      authed(res).userId,
      idParam(req),
      parseBody(ReportInput, req).reason,
    );
    res.status(204).end();
  });

  app.get('/api/cron/purge', async (req, res) => {
    const secret = deps.cronSecret();
    const given = Buffer.from(req.headers.authorization ?? '');
    const wanted = Buffer.from(`Bearer ${secret}`);
    if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new HttpError(401, 'UNAUTHORIZED');
    }
    res.json({ deletedGuests: await purge(deps.db()) });
  });

  app.use(notFound);
  app.use(onError);
  return app;
}
