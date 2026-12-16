import type { PlanItem, Schedule } from '@talewalk/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const tz = { withTimezone: true } as const;
const created = () => timestamp('created_at', tz).defaultNow().notNull();
const updated = () =>
  timestamp('updated_at', tz)
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

// --- Better Auth -------------------------------------------------------------------------------

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: created(),
  updatedAt: updated(),
  locale: text('locale').default('en').notNull(),
  isGuest: boolean('is_guest').default(false).notNull(),
  lastSeenAt: timestamp('last_seen_at', tz).defaultNow().notNull(),
  ageConfirmedAt: timestamp('age_confirmed_at', tz),
});

const userId = () =>
  text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', tz).notNull(),
    token: text('token').notNull().unique(),
    createdAt: created(),
    updatedAt: updated(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: userId(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
);

export const accounts = pgTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: userId(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', tz),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', tz),
    scope: text('scope'),
    password: text('password'),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index('accounts_user_id_idx').on(t.userId)],
);

export const verifications = pgTable(
  'verifications',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', tz).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index('verifications_identifier_idx').on(t.identifier)],
);

/** Apple's refresh token, encrypted; only used to revoke it when the account is deleted. */
export const appleTokens = pgTable('apple_tokens', {
  userId: userId().primaryKey(),
  tokenEncrypted: text('token_encrypted').notNull(),
  createdAt: created(),
});

/** Counters for login, guests and mail. Keys are HMACs, never an email or IP in clear text. */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  windowStart: timestamp('window_start', tz).notNull(),
  count: integer('count').notNull(),
});

// --- Game --------------------------------------------------------------------------------------

export const profiles = pgTable('profiles', {
  userId: userId().primaryKey(),
  characterType: text('character_type').notNull(),
  characterName: text('character_name').notNull(),
  characterColor: text('character_color').notNull(),
  aiConsentAt: timestamp('ai_consent_at', tz),
  voiceConsentAt: timestamp('voice_consent_at', tz),
  remindersEnabled: boolean('reminders_enabled').default(false).notNull(),
  theme: text('theme').default('system').notNull(),
  timezone: text('timezone').default('Europe/Copenhagen').notNull(),
});

export const habits = pgTable(
  'habits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    name: text('name').notNull(),
    cue: text('cue').notNull(),
    size: text('size').notNull(),
    schedule: jsonb('schedule').$type<Schedule>().notNull(),
    reminderTime: text('reminder_time'),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    excludeFromAi: boolean('exclude_from_ai').default(false).notNull(),
    archivedAt: timestamp('archived_at', tz),
    createdAt: created(),
  },
  (t) => [index('habits_user_idx').on(t.userId)],
);

export const checkins = pgTable(
  'checkins',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    habitId: uuid('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    localDate: date('local_date').notNull(),
    checkedAt: timestamp('checked_at', tz).notNull(),
    createdAt: created(),
    undoneAt: timestamp('undone_at', tz),
  },
  (t) => [
    uniqueIndex('checkins_active_uq')
      .on(t.habitId, t.localDate)
      .where(sql`${t.undoneAt} is null`),
    index('checkins_user_idx').on(t.userId),
  ],
);

/**
 * Things the user did besides their habits, confirmed by the user after a voice check-in.
 * The label is the user's confirmed words (at most 40 characters); the rules engine gives the XP.
 */
export const extras = pgTable(
  'extras',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    localDate: date('local_date').notNull(),
    label: text('label').notNull(),
    checkedAt: timestamp('checked_at', tz).notNull(),
    createdAt: created(),
  },
  (t) => [index('extras_user_idx').on(t.userId, t.localDate)],
);

export const dayPlans = pgTable(
  'day_plans',
  {
    userId: userId(),
    localDate: date('local_date').notNull(),
    habitIds: jsonb('habit_ids').$type<PlanItem[]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.localDate] })],
);

export const seasons = pgTable(
  'seasons',
  {
    userId: userId(),
    seasonNumber: integer('season_number').notNull(),
    rulesVersion: integer('rules_version').notNull(),
    startedOn: date('started_on').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.seasonNumber] })],
);

/** Derived from checkins + day_plans + seasons by the rules engine; can always be recomputed. */
export const gameState = pgTable('game_state', {
  userId: userId().primaryKey(),
  seasonNumber: integer('season_number').notNull(),
  seasonStartedOn: date('season_started_on'),
  xp: integer('xp').notNull(),
  level: integer('level').notNull(),
  streak: integer('streak').notNull(),
  bestStreak: integer('best_streak').notNull(),
  freezes: integer('freezes').notNull(),
  mapStage: integer('map_stage').notNull(),
  updatedAt: updated(),
});

export const badges = pgTable(
  'badges',
  {
    userId: userId(),
    badgeKey: text('badge_key').notNull(),
    earnedOn: date('earned_on').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeKey] })],
);

export const chapters = pgTable(
  'chapters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    seasonNumber: integer('season_number').notNull(),
    weekNumber: integer('week_number').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    cliffhanger: text('cliffhanger').notNull(),
    source: text('source').$type<'ai' | 'template'>().notNull(),
    model: text('model'),
    hiddenAt: timestamp('hidden_at', tz),
    createdAt: created(),
  },
  (t) => [unique('chapters_week_uq').on(t.userId, t.seasonNumber, t.weekNumber)],
);

export const chapterReports = pgTable('chapter_reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  chapterId: uuid('chapter_id')
    .notNull()
    .references(() => chapters.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  createdAt: created(),
});

/** Numbers only – never the content of a request. */
export const aiRequests = pgTable(
  'ai_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    kind: text('kind').$type<'designer' | 'chapter' | 'voice'>().notNull(),
    model: text('model').notNull(),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    scribeSeconds: real('scribe_seconds'),
    latencyMs: integer('latency_ms'),
    status: text('status').notNull(),
    isGuest: boolean('is_guest').default(false).notNull(),
    createdAt: created(),
  },
  (t) => [
    index('ai_requests_user_idx').on(t.userId, t.createdAt),
    index('ai_requests_guest_idx').on(t.isGuest, t.createdAt),
  ],
);
