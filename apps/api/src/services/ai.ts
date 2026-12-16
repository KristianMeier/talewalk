import {
  AUDIO_MAX_SECONDS,
  addDays,
  computeGame,
  dateRange,
  goalCategory,
  type IdeasResponse,
  lastFinishedWeek,
  localDateOf,
  type Locale,
  rulesFor,
  templateChapter,
  type VoiceResponse,
  weekday,
  weekNumber,
  type Chapter,
  type WeekFacts,
} from '@talewalk/shared';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { type Ai, AiError, type ChapterInput, type Usage } from '../ai/claude.js';
import { type Audio, ScribeError, type Transcriber } from '../ai/scribe.js';
import { type AppDb, rowsOf } from '../db/client.js';
import * as t from '../db/schema.js';
import { type Authed, HttpError } from '../lib/http.js';
import { hashKey } from '../lib/crypto.js';
import { fillPlans, refreshGame, timezoneOf } from './game.js';

export type AiLimits = {
  designer: number;
  voice: number;
  chapter: number;
  guestIp: number;
  guestTotal: number;
};
export const AI_LIMITS: AiLimits = {
  designer: 20,
  voice: 20,
  chapter: 2,
  guestIp: 40,
  guestTotal: 300,
};

export type AiContext = {
  db: AppDb;
  ai: Ai;
  transcribe: Transcriber;
  user: Authed;
  ip: string;
  secret: string;
  limits: AiLimits;
};

type Kind = 'designer' | 'chapter' | 'voice';

/** Takes a slot in the database before any paid call. Null = a limit is reached. */
async function reserve(c: AiContext, kind: Kind, model: string): Promise<string | null> {
  const ipKey = hashKey(`${c.ip}|${new Date().toISOString().slice(0, 10)}`, c.secret);
  const res = await c.db.execute(sql`select reserve_ai_request(${c.user.userId}, ${kind}, ${model},
    ${c.limits[kind]}::int, ${c.user.isGuest}::boolean, ${ipKey}, ${c.limits.guestIp}::int, ${c.limits.guestTotal}::int) as id`);
  return rowsOf<{ id: string | null }>(res)[0]?.id ?? null;
}

async function finish(
  c: AiContext,
  id: string,
  started: number,
  status: string,
  usage?: Usage,
  scribeSeconds?: number | null,
): Promise<void> {
  try {
    await c.db
      .update(t.aiRequests)
      .set({
        status,
        latencyMs: Date.now() - started,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        ...(scribeSeconds === undefined ? {} : { scribeSeconds }),
      })
      .where(eq(t.aiRequests.id, id));
  } catch {
    console.error('Could not update ai_requests');
  }
}

async function consent(db: AppDb, userId: string) {
  const [row] = await db
    .select({ profile: t.profiles, locale: t.users.locale })
    .from(t.users)
    .leftJoin(t.profiles, eq(t.profiles.userId, t.users.id))
    .where(eq(t.users.id, userId));
  return {
    profile: row?.profile ?? null,
    locale: (row?.locale === 'da' ? 'da' : 'en') as Locale,
    text: !!row?.profile?.aiConsentAt,
    voice: !!row?.profile?.voiceConsentAt,
  };
}

// --- Habit designer ----------------------------------------------------------------------------

export async function habitIdeas(c: AiContext, goal: string): Promise<IdeasResponse> {
  const { text, locale } = await consent(c.db, c.user.userId);
  if (!text) throw new HttpError(403, 'CONSENT_REQUIRED');
  // Sensitive goals never leave the server.
  const first = goalCategory(goal);
  if (first !== 'ok') return { kind: first, ideas: [] };
  const id = await reserve(c, 'designer', c.ai.models.fast);
  if (!id) return { kind: 'unavailable', ideas: [] };
  const started = Date.now();
  try {
    const { output, usage } = await c.ai.designer({ goal, locale });
    await finish(c, id, started, output.category, usage);
    if (output.category === 'ok') return { kind: 'ideas', ideas: output.ideas };
    return { kind: output.category === 'unsafe' ? 'unavailable' : output.category, ideas: [] };
  } catch (err) {
    await finish(
      c,
      id,
      started,
      err instanceof AiError ? err.code : 'failed',
      err instanceof AiError ? err.usage : undefined,
    );
    return { kind: 'unavailable', ideas: [] };
  }
}

// --- Voice check-in ----------------------------------------------------------------------------

export async function voiceCheckin(
  c: AiContext,
  audio: Audio,
  now = new Date(),
): Promise<VoiceResponse> {
  const { voice, locale } = await consent(c.db, c.user.userId);
  if (!voice) throw new HttpError(403, 'CONSENT_REQUIRED');
  const { db, user } = c;
  const today = localDateOf(now, await timezoneOf(db, user.userId));
  const yesterday = addDays(today, -1);
  await fillPlans(db, user.userId, today);
  const [plans, habits] = await Promise.all([
    db.select().from(t.dayPlans).where(eq(t.dayPlans.userId, user.userId)),
    db
      .select()
      .from(t.habits)
      .where(
        and(
          eq(t.habits.userId, user.userId),
          isNull(t.habits.archivedAt),
          eq(t.habits.excludeFromAi, false),
        ),
      ),
  ]);
  const planned = (date: string, id: string) =>
    plans.some((p) => p.localDate === date && p.habitIds.some((x) => x.id === id));
  const list = habits
    .map((h, i) => ({
      id: h.id,
      ref: `h${i + 1}`,
      name: h.name,
      days: (['today', 'yesterday'] as const).filter((d) =>
        planned(d === 'today' ? today : yesterday, h.id),
      ),
    }))
    .filter((h) => h.days.length);

  const requestId = await reserve(c, 'voice', c.ai.models.fast);
  if (!requestId) throw new HttpError(429, 'RATE_LIMITED');
  const started = Date.now();
  let seconds: number | null = null;
  try {
    const heard = await c.transcribe(audio, locale);
    seconds = heard.seconds;
    if (seconds !== null && seconds > AUDIO_MAX_SECONDS + 2) {
      await finish(c, requestId, started, 'too_long', undefined, seconds);
      throw new HttpError(413, 'AUDIO_TOO_LONG');
    }
    if (!list.length) {
      await finish(c, requestId, started, 'no_habits', undefined, seconds);
      return { transcript: heard.text, suggestions: [], extras: [] };
    }
    const { output, usage } = await c.ai.voice({
      transcript: heard.text,
      locale,
      habits: list.map(({ ref, name, days }) => ({ ref, name, days })),
    });
    await finish(c, requestId, started, 'ok', usage, seconds);
    // Only ids from the list, and only the days they are planned on.
    const suggestions = output.done.flatMap((d) => {
      const h = list.find((x) => x.ref === d.habit && x.days.includes(d.day));
      return h ? [{ habitId: h.id, localDate: d.day === 'today' ? today : yesterday }] : [];
    });
    const day = (d: 'today' | 'yesterday') => (d === 'today' ? today : yesterday);
    // Nothing is saved here: the user confirms, and POST /api/extras saves.
    const extras = output.extras.map((x) => ({ label: x.what, localDate: day(x.day) }));
    return { transcript: heard.text, suggestions, extras };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err instanceof ScribeError) {
      await finish(c, requestId, started, `scribe_${err.code}`, undefined, err.seconds);
      throw err.code === 'empty'
        ? new HttpError(422, 'EMPTY_TRANSCRIPT')
        : new HttpError(502, 'AI_FAILED');
    }
    await finish(
      c,
      requestId,
      started,
      err instanceof AiError ? err.code : 'failed',
      err instanceof AiError ? err.usage : undefined,
      seconds,
    );
    throw new HttpError(502, 'AI_FAILED');
  }
}

// --- The week's chapter ------------------------------------------------------------------------

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayName = (date: string) => WEEKDAYS[weekday(date) - 1] ?? '';

const toChapter = (c: typeof t.chapters.$inferSelect): Chapter => ({
  id: c.id,
  seasonNumber: c.seasonNumber,
  weekNumber: c.weekNumber,
  title: c.title,
  body: c.body,
  cliffhanger: c.cliffhanger,
  source: c.source,
  createdAt: c.createdAt.toISOString(),
});

export async function listChapters(db: AppDb, userId: string): Promise<Chapter[]> {
  const rows = await db
    .select()
    .from(t.chapters)
    .where(and(eq(t.chapters.userId, userId), isNull(t.chapters.hiddenAt)))
    .orderBy(desc(t.chapters.seasonNumber), desc(t.chapters.weekNumber));
  return rows.map(toChapter);
}

/**
 * Writes the chapter about the last finished week (Monday–Sunday) if it is missing. Idempotent.
 * Never fails because of the AI: without consent, a free slot or a valid answer, the template is used.
 */
export async function ensureChapter(c: AiContext, now = new Date()): Promise<void> {
  const { db, user } = c;
  const timeZone = await timezoneOf(db, user.userId);
  const today = localDateOf(now, timeZone);
  await fillPlans(db, user.userId, today);
  const monday = lastFinishedWeek(today);
  const sunday = addDays(monday, 6);
  const week = new Set(dateRange(monday, sunday));
  const { history } = await refreshGame(db, user.userId, timeZone, today);
  if (!history.plans.some((p) => week.has(p.date) && p.items.length)) return;

  const seasonRows = await db.select().from(t.seasons).where(eq(t.seasons.userId, user.userId));
  const rules = (n: number) => rulesFor(seasonRows.find((s) => s.seasonNumber === n)?.rulesVersion);
  // The state as it was when the week was over.
  const upTo = (exclude: Set<string>) =>
    computeGame(
      {
        plans: history.plans
          .filter((p) => p.date <= sunday)
          .map((p) => ({ date: p.date, items: p.items.filter((i) => !exclude.has(i.id)) })),
        checkins: history.checkins.filter((x) => x.date <= sunday && !exclude.has(x.habitId)),
      },
      addDays(sunday, 1),
      rules,
    );
  const all = upTo(new Set());
  const seasonNumber = all.seasonNumber;
  // Season 1 is counted from the first plan, not the first check-in: otherwise the first real week
  // could get the number of an earlier, empty one.
  const firstPlan = history.plans.map((p) => p.date).sort()[0] ?? monday;
  const start = seasonNumber === 1 ? firstPlan : (all.seasonStartedOn ?? firstPlan);
  const number = weekNumber(start, sunday);
  const key = and(
    eq(t.chapters.userId, user.userId),
    eq(t.chapters.seasonNumber, seasonNumber),
    eq(t.chapters.weekNumber, number),
  );
  const [existing] = await db.select({ id: t.chapters.id }).from(t.chapters).where(key);
  if (existing) return;

  const [{ profile, locale, text }, habits] = await Promise.all([
    consent(db, user.userId),
    db.select().from(t.habits).where(eq(t.habits.userId, user.userId)),
  ]);
  const doneDays = (id: string) =>
    history.checkins
      .filter((x) => x.habitId === id && week.has(x.date))
      .map((x) => x.date)
      .sort();
  const plannedIds = new Set(
    history.plans.filter((p) => week.has(p.date)).flatMap((p) => p.items.map((i) => i.id)),
  );
  // A deleted habit has no name any more and is left out.
  const inWeek = habits.filter((h) => h.name && plannedIds.has(h.id));
  const facts: WeekFacts = {
    locale,
    characterName: profile?.characterName ?? '',
    stages: all.stageDates.filter((d) => week.has(d)).length,
    habits: inWeek.map((h) => ({ name: h.name, days: doneDays(h.id).length })),
    comeback: all.comebackDates.some((d) => week.has(d)),
    mapStage: all.mapStage,
    weekNumber: number,
  };

  let chapter = {
    ...templateChapter(facts),
    source: 'template' as 'ai' | 'template',
    model: null as string | null,
  };
  const shared = inWeek.filter((h) => !h.excludeFromAi);
  const requestId =
    text && profile && shared.length ? await reserve(c, 'chapter', c.ai.models.story) : null;
  if (requestId && profile) {
    const started = Date.now();
    // Private habits are left out of everything the AI sees, also of the numbers.
    const seen = upTo(new Set(habits.filter((h) => h.excludeFromAi || !h.name).map((h) => h.id)));
    const inThisWeek = (dates: string[]) => dates.filter((d) => week.has(d));
    const input: ChapterInput = {
      locale,
      companion: { name: profile.characterName, type: profile.characterType },
      theme: 'The Coast Path, from the fishing village to the lighthouse',
      stages: inThisWeek(seen.stageDates).length,
      habits: shared.map((h, i) => ({
        ref: `h${i + 1}`,
        name: h.name,
        days: doneDays(h.id).map(dayName),
      })),
      streak: seen.streak,
      freezeDays: inThisWeek(seen.freezeDates).map(dayName),
      comebackDays: inThisWeek(seen.comebackDates).map(dayName),
    };
    try {
      const { output, usage, model } = await c.ai.chapter(input);
      await finish(c, requestId, started, 'ok', usage);
      chapter = {
        title: output.title,
        body: output.body,
        cliffhanger: output.cliffhanger,
        source: 'ai',
        model,
      };
    } catch (err) {
      await finish(
        c,
        requestId,
        started,
        err instanceof AiError ? err.code : 'failed',
        err instanceof AiError ? err.usage : undefined,
      );
    }
  }
  await db
    .insert(t.chapters)
    .values({ userId: user.userId, seasonNumber, weekNumber: number, ...chapter })
    .onConflictDoNothing();
}

const ownChapter = (userId: string, id: string) =>
  and(eq(t.chapters.id, id), eq(t.chapters.userId, userId));

export async function hideChapter(db: AppDb, userId: string, id: string): Promise<void> {
  const [row] = await db
    .update(t.chapters)
    .set({ hiddenAt: new Date() })
    .where(ownChapter(userId, id))
    .returning({ id: t.chapters.id });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
}

/** Stores the chapter's id and a fixed reason only, and hides the chapter at once. */
export async function reportChapter(
  db: AppDb,
  userId: string,
  id: string,
  reason: string,
): Promise<void> {
  await hideChapter(db, userId, id);
  await db.insert(t.chapterReports).values({ userId, chapterId: id, reason });
}
