import {
  addDays,
  type BadgeKey,
  checkinProblem,
  computeGame,
  CURRENT_RULES,
  dateRange,
  type ExtraInput,
  type GameResponse,
  extraAllowed,
  type GameState,
  type HabitInput,
  type Habit,
  type History,
  localDateOf,
  localHourOf,
  MAX_ACTIVE_HABITS,
  type PlanItem,
  planFor,
  rulesFor,
} from '@talewalk/shared';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { type AppDb, rowsOf } from '../db/client.js';
import * as t from '../db/schema.js';
import { HttpError } from '../lib/http.js';

export type HabitRow = typeof t.habits.$inferSelect;

export const toHabit = (h: HabitRow): Habit => ({
  id: h.id,
  name: h.name,
  cue: h.cue,
  size: h.size,
  schedule: h.schedule,
  reminderTime: h.reminderTime,
  icon: h.icon as Habit['icon'],
  color: h.color as Habit['color'],
  excludeFromAi: h.excludeFromAi,
  sortOrder: h.sortOrder,
  createdAt: h.createdAt.toISOString(),
});

export async function timezoneOf(db: AppDb, userId: string): Promise<string> {
  const [p] = await db
    .select({ timezone: t.profiles.timezone })
    .from(t.profiles)
    .where(eq(t.profiles.userId, userId));
  return p?.timezone ?? 'Europe/Copenhagen';
}

export const activeHabits = (db: AppDb, userId: string) =>
  db
    .select()
    .from(t.habits)
    .where(and(eq(t.habits.userId, userId), isNull(t.habits.archivedAt)))
    .orderBy(asc(t.habits.sortOrder), asc(t.habits.createdAt));

/**
 * Fills the missing day plans up to today, from the habits as they are now. Called before every
 * habit change, so a change never rewrites the past.
 */
export async function fillPlans(db: AppDb, userId: string, today: string): Promise<void> {
  const [last] = await db
    .select({ date: sql<string | null>`max(${t.dayPlans.localDate})::text` })
    .from(t.dayPlans)
    .where(eq(t.dayPlans.userId, userId));
  if (last?.date && last.date >= today) return;
  const habits = (await activeHabits(db, userId)).map((h) => ({
    id: h.id,
    schedule: h.schedule,
    archived: false,
  }));
  const from = last?.date ? addDays(last.date, 1) : today;
  // Nobody needs years of empty plans: the middle of a long break is neutral. The last 8 days are
  // always there, for yesterday and for an offline queue.
  const dates = dateRange(from, today);
  const wanted = dates.length > 60 ? [...dates.slice(0, 52), ...dates.slice(-8)] : dates;
  await db
    .insert(t.dayPlans)
    .values(
      wanted.map((localDate) => ({ userId, localDate, habitIds: planFor(localDate, habits) })),
    )
    .onConflictDoNothing();
}

/** After a habit change: today's plan follows the habits, but keeps what is already checked off. */
export async function rewriteToday(db: AppDb, userId: string, today: string): Promise<void> {
  const [habits, done, [old]] = await Promise.all([
    activeHabits(db, userId),
    db
      .select({ id: t.checkins.habitId })
      .from(t.checkins)
      .where(
        and(
          eq(t.checkins.userId, userId),
          eq(t.checkins.localDate, today),
          isNull(t.checkins.undoneAt),
        ),
      ),
    db
      .select()
      .from(t.dayPlans)
      .where(and(eq(t.dayPlans.userId, userId), eq(t.dayPlans.localDate, today))),
  ]);
  const plan = planFor(
    today,
    habits.map((h) => ({ id: h.id, schedule: h.schedule, archived: false })),
  );
  const doneIds = new Set(done.map((d) => d.id));
  const kept = (old?.habitIds ?? []).filter(
    (p) => doneIds.has(p.id) && !plan.some((x) => x.id === p.id),
  );
  const habitIds: PlanItem[] = [...plan, ...kept];
  await db
    .insert(t.dayPlans)
    .values({ userId, localDate: today, habitIds })
    .onConflictDoUpdate({ target: [t.dayPlans.userId, t.dayPlans.localDate], set: { habitIds } });
}

export type Loaded = {
  state: GameState;
  history: History;
  plans: { date: string; items: PlanItem[] }[];
  checkins: { id: string; habitId: string; date: string }[];
  extras: { id: string; label: string; date: string }[];
};

/** Recomputes everything from the stored history and stores the derived rows. */
export async function refreshGame(
  db: AppDb,
  userId: string,
  timeZone: string,
  today: string,
): Promise<Loaded & { newBadges: BadgeKey[] }> {
  const [planRows, checkinRows, seasonRows, badgeRows, extraRows] = await Promise.all([
    db
      .select()
      .from(t.dayPlans)
      .where(eq(t.dayPlans.userId, userId))
      .orderBy(asc(t.dayPlans.localDate)),
    db
      .select()
      .from(t.checkins)
      .where(and(eq(t.checkins.userId, userId), isNull(t.checkins.undoneAt))),
    db.select().from(t.seasons).where(eq(t.seasons.userId, userId)),
    db.select().from(t.badges).where(eq(t.badges.userId, userId)),
    db.select().from(t.extras).where(eq(t.extras.userId, userId)).orderBy(asc(t.extras.checkedAt)),
  ]);
  const plans = planRows.map((p) => ({ date: p.localDate, items: p.habitIds }));
  const history: History = {
    plans,
    checkins: checkinRows.map((c) => ({
      habitId: c.habitId,
      date: c.localDate,
      checkedAt: c.checkedAt.getTime(),
      ...(localDateOf(c.checkedAt, timeZone) === c.localDate
        ? { hour: localHourOf(c.checkedAt, timeZone) }
        : {}),
    })),
    extras: extraRows.map((x) => ({ date: x.localDate })),
  };
  const versions = new Map(seasonRows.map((s) => [s.seasonNumber, s.rulesVersion]));
  const state = computeGame(history, today, (n) => rulesFor(versions.get(n) ?? CURRENT_RULES));

  const derived = {
    seasonNumber: state.seasonNumber,
    seasonStartedOn: state.seasonStartedOn,
    xp: state.xp,
    level: state.level,
    streak: state.streak,
    bestStreak: state.bestStreak,
    freezes: state.freezes,
    mapStage: state.mapStage,
  };
  const earned = Object.entries(state.badges) as [BadgeKey, string][];
  const had = new Set(badgeRows.map((b) => b.badgeKey));
  const gone = badgeRows.map((b) => b.badgeKey).filter((k) => !(k in state.badges));
  const goneSeasons = seasonRows
    .map((s) => s.seasonNumber)
    .filter((n) => !state.seasons.some((s) => s.number === n));
  await Promise.all([
    db
      .insert(t.gameState)
      .values({ userId, ...derived })
      .onConflictDoUpdate({
        target: t.gameState.userId,
        set: { ...derived, updatedAt: new Date() },
      }),
    ...state.seasons.map((s) =>
      db
        .insert(t.seasons)
        .values({
          userId,
          seasonNumber: s.number,
          rulesVersion: versions.get(s.number) ?? CURRENT_RULES,
          startedOn: s.startedOn,
        })
        .onConflictDoUpdate({
          target: [t.seasons.userId, t.seasons.seasonNumber],
          set: { startedOn: s.startedOn },
        }),
    ),
    ...(earned.length
      ? [
          db
            .insert(t.badges)
            .values(earned.map(([badgeKey, earnedOn]) => ({ userId, badgeKey, earnedOn })))
            .onConflictDoUpdate({
              target: [t.badges.userId, t.badges.badgeKey],
              set: { earnedOn: sql`excluded.earned_on` },
            }),
        ]
      : []),
    ...(gone.length
      ? [
          db
            .delete(t.badges)
            .where(and(eq(t.badges.userId, userId), inArray(t.badges.badgeKey, gone))),
        ]
      : []),
    ...(goneSeasons.length
      ? [
          db
            .delete(t.seasons)
            .where(and(eq(t.seasons.userId, userId), inArray(t.seasons.seasonNumber, goneSeasons))),
        ]
      : []),
  ]);
  return {
    state,
    history,
    plans,
    checkins: checkinRows.map((c) => ({ id: c.id, habitId: c.habitId, date: c.localDate })),
    extras: extraRows.map((x) => ({ id: x.id, label: x.label, date: x.localDate })),
    newBadges: earned.map(([k]) => k).filter((k) => !had.has(k)),
  };
}

export async function loadGame(db: AppDb, userId: string, now = new Date()): Promise<GameResponse> {
  const timeZone = await timezoneOf(db, userId);
  const today = localDateOf(now, timeZone);
  await fillPlans(db, userId, today);
  const [habits, game] = await Promise.all([
    activeHabits(db, userId),
    refreshGame(db, userId, timeZone, today),
  ]);
  const { state } = game;
  const day = (date: string) => ({
    date,
    plan: game.plans.find((p) => p.date === date)?.items ?? [],
    checkins: game.checkins
      .filter((c) => c.date === date)
      .map((c) => ({ id: c.id, habitId: c.habitId, localDate: c.date })),
    extras: game.extras
      .filter((x) => x.date === date)
      .map((x) => ({ id: x.id, label: x.label, localDate: x.date })),
  });
  const start = state.seasonStartedOn ?? today;
  const heatmap = dateRange(start, today).map((date) => {
    const d = day(date);
    const fixed = d.plan.filter((p) => p.perWeek === undefined);
    const done = new Set(d.checkins.map((c) => c.habitId));
    const all = fixed.length > 0 && fixed.every((p) => done.has(p.id));
    return { date, level: done.size === 0 ? 0 : all ? 2 : 1 };
  });
  return {
    today,
    state: {
      seasonNumber: state.seasonNumber,
      xp: state.xp,
      level: state.level,
      streak: state.streak,
      bestStreak: state.bestStreak,
      freezes: state.freezes,
      mapStage: state.mapStage,
      comebackPending: state.comebackPending,
    },
    badges: Object.entries(state.badges).map(([key, earnedOn]) => ({ key, earnedOn })),
    habits: habits.map(toHabit),
    days: [day(addDays(today, -1)), day(today)],
    heatmap: heatmap.slice(-140),
    newBadges: game.newBadges,
  };
}

// --- Habits ------------------------------------------------------------------------------------

async function today(db: AppDb, userId: string): Promise<string> {
  return localDateOf(new Date(), await timezoneOf(db, userId));
}

export async function createHabit(
  db: AppDb,
  userId: string,
  input: HabitInput & { id?: string | undefined },
): Promise<Habit> {
  const date = await today(db, userId);
  await fillPlans(db, userId, date);
  const schedule = JSON.stringify(input.schedule);
  // Counted in the same statement, so two taps cannot pass the limit one after the other.
  const res = await db.execute(sql`
    insert into habits (id, user_id, name, cue, size, schedule, reminder_time, icon, color, exclude_from_ai, sort_order)
    select coalesce(${input.id ?? null}::uuid, gen_random_uuid()), ${userId}::text, ${input.name}::text, ${input.cue}::text, ${input.size}::text, ${schedule}::jsonb,
      ${input.reminderTime}::text, ${input.icon}::text, ${input.color}::text, ${input.excludeFromAi}::boolean,
      (select coalesce(max(sort_order), 0) + 1 from habits where user_id = ${userId})
    where (select count(*) from habits where user_id = ${userId} and archived_at is null) < ${MAX_ACTIVE_HABITS}::int
    on conflict (id) do nothing
    returning id`);
  let id = rowsOf<{ id: string }>(res)[0]?.id;
  if (!id && input.id) {
    // The same request again: answer with what it created, if it is this user's.
    const [again] = await db.select().from(t.habits).where(owned(userId, input.id));
    id = again?.id;
  }
  if (!id) throw new HttpError(409, 'HABIT_LIMIT');
  await rewriteToday(db, userId, date);
  const [row] = await db.select().from(t.habits).where(eq(t.habits.id, id));
  return toHabit(row as HabitRow);
}

const owned = (userId: string, id: string) =>
  and(eq(t.habits.id, id), eq(t.habits.userId, userId), isNull(t.habits.archivedAt));

export async function updateHabit(
  db: AppDb,
  userId: string,
  id: string,
  patch: Partial<HabitInput>,
): Promise<Habit> {
  const date = await today(db, userId);
  await fillPlans(db, userId, date);
  const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  if (!Object.keys(set).length) throw new HttpError(400, 'BAD_REQUEST');
  const [row] = await db.update(t.habits).set(set).where(owned(userId, id)).returning();
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  await rewriteToday(db, userId, date);
  return toHabit(row);
}

/** Archived, with its texts emptied: only the id stays, because the points need it. */
export async function deleteHabit(db: AppDb, userId: string, id: string): Promise<void> {
  const date = await today(db, userId);
  await fillPlans(db, userId, date);
  const [row] = await db
    .update(t.habits)
    .set({ archivedAt: new Date(), name: '', cue: '', size: '', reminderTime: null })
    .where(owned(userId, id))
    .returning({ id: t.habits.id });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  await rewriteToday(db, userId, date);
}

// --- Check-ins ---------------------------------------------------------------------------------

export async function checkIn(
  db: AppDb,
  userId: string,
  input: { habitId: string; localDate: string; checkedAt: string },
  now = new Date(),
): Promise<void> {
  const timeZone = await timezoneOf(db, userId);
  const checkedAt = new Date(input.checkedAt);
  if (checkinProblem(input.localDate, checkedAt, timeZone, now)) {
    throw new HttpError(422, 'WRONG_DAY');
  }
  await fillPlans(db, userId, localDateOf(now, timeZone));
  const [plan] = await db
    .select()
    .from(t.dayPlans)
    .where(and(eq(t.dayPlans.userId, userId), eq(t.dayPlans.localDate, input.localDate)));
  if (!plan?.habitIds.some((p) => p.id === input.habitId)) throw new HttpError(422, 'NOT_PLANNED');
  // Idempotent: the same habit and day again changes nothing.
  await db
    .insert(t.checkins)
    .values({ userId, habitId: input.habitId, localDate: input.localDate, checkedAt })
    .onConflictDoNothing();
}

export async function undoCheckIn(
  db: AppDb,
  userId: string,
  id: string,
  now = new Date(),
): Promise<void> {
  const today = localDateOf(now, await timezoneOf(db, userId));
  const [row] = await db
    .update(t.checkins)
    .set({ undoneAt: now })
    .where(
      and(
        eq(t.checkins.id, id),
        eq(t.checkins.userId, userId),
        isNull(t.checkins.undoneAt),
        inArray(t.checkins.localDate, [today, addDays(today, -1)]),
      ),
    )
    .returning({ id: t.checkins.id });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
}

// --- Extra activities --------------------------------------------------------------------------

/**
 * Something done besides the habits, after the user confirmed it. Today or yesterday only, and at
 * most maxExtrasPerDay a day; the rules engine decides the XP.
 */
export async function addExtra(
  db: AppDb,
  userId: string,
  input: ExtraInput,
  now = new Date(),
): Promise<void> {
  const timeZone = await timezoneOf(db, userId);
  const checkedAt = new Date(input.checkedAt);
  if (checkinProblem(input.localDate, checkedAt, timeZone, now)) {
    throw new HttpError(422, 'WRONG_DAY');
  }
  // The same line of defence as the voice answer: nothing about health or worse earns points.
  if (!extraAllowed(input.label)) throw new HttpError(422, 'EXTRA_NOT_ALLOWED');
  const max = rulesFor(undefined).maxExtrasPerDay;
  // Counted in the same statement, so two taps cannot pass the limit one after the other.
  const res = await db.execute(sql`
    insert into extras (id, user_id, local_date, label, checked_at)
    select coalesce(${input.id ?? null}::uuid, gen_random_uuid()), ${userId}::text, ${input.localDate}::date,
      ${input.label}::text, ${checkedAt.toISOString()}::timestamptz
    where (select count(*) from extras where user_id = ${userId} and local_date = ${input.localDate}::date) < ${max}::int
    on conflict (id) do nothing
    returning id`);
  if (rowsOf<{ id: string }>(res)[0]) return;
  if (input.id) {
    const [again] = await db
      .select({ id: t.extras.id })
      .from(t.extras)
      .where(and(eq(t.extras.id, input.id), eq(t.extras.userId, userId)));
    if (again) return;
  }
  throw new HttpError(409, 'EXTRA_LIMIT');
}

export async function removeExtra(
  db: AppDb,
  userId: string,
  id: string,
  now = new Date(),
): Promise<void> {
  const today = localDateOf(now, await timezoneOf(db, userId));
  const [row] = await db
    .delete(t.extras)
    .where(
      and(
        eq(t.extras.id, id),
        eq(t.extras.userId, userId),
        inArray(t.extras.localDate, [today, addDays(today, -1)]),
      ),
    )
    .returning({ id: t.extras.id });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
}
