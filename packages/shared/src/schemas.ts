import * as z from 'zod/mini';
import { isTimeZone } from './engine/dates.js';

export const CHARACTERS = ['fox', 'owl', 'bear', 'hare'] as const;
export const COLORS = ['amber', 'coral', 'teal', 'indigo', 'moss', 'plum'] as const;
export const HABIT_ICONS = [
  'book.fill',
  'leaf.fill',
  'pencil',
  'music.note',
  'paintbrush.fill',
  'house.fill',
  'phone.fill',
  'envelope.fill',
  'globe',
  'camera.fill',
  'star.fill',
  'bicycle',
  'cup.and.saucer.fill',
  'bed.double.fill',
  'sparkles',
  'hammer.fill',
] as const;
export const LOCALES = ['da', 'en'] as const;
export const THEMES = ['system', 'light', 'dark'] as const;
export const REPORT_REASONS = ['offensive', 'wrong', 'health', 'other'] as const;

export type Locale = (typeof LOCALES)[number];
export type Character = (typeof CHARACTERS)[number];
export type Color = (typeof COLORS)[number];

const date = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
const text = (max: number) => z.string().check(z.trim(), z.maxLength(max));
const required = (max: number) => z.string().check(z.trim(), z.minLength(1), z.maxLength(max));

export const ScheduleSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('daily') }),
  z.object({
    type: z.literal('weekdays'),
    days: z.array(z.int().check(z.gte(1), z.lte(7))).check(z.minLength(1), z.maxLength(7)),
  }),
  z.object({ type: z.literal('perWeek'), times: z.int().check(z.gte(1), z.lte(7)) }),
]);

export const HABIT_NAME_MAX = 40;
export const CUE_MAX = 140;

export const HabitInput = z.object({
  name: required(HABIT_NAME_MAX),
  cue: text(CUE_MAX),
  size: text(40),
  schedule: ScheduleSchema,
  reminderTime: z.nullable(z.string().check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/))),
  icon: z.enum(HABIT_ICONS),
  color: z.enum(COLORS),
  excludeFromAi: z.boolean(),
});
export type HabitInput = z.infer<typeof HabitInput>;
/** The app makes the id, so a repeated request creates nothing twice. */
export const NewHabit = z.object({ ...HabitInput.shape, id: z.optional(z.uuid()) });
export const HabitPatch = z.partial(HabitInput);

export const Habit = z.object({
  id: z.string(),
  ...HabitInput.shape,
  sortOrder: z.number(),
  createdAt: z.string(),
});
export type Habit = z.infer<typeof Habit>;

export const ProfileInput = z.partial(
  z.object({
    characterType: z.enum(CHARACTERS),
    characterName: required(20),
    characterColor: z.enum(COLORS),
    aiConsent: z.boolean(),
    voiceConsent: z.boolean(),
    remindersEnabled: z.boolean(),
    theme: z.enum(THEMES),
    timezone: z.string().check(z.maxLength(64), z.refine(isTimeZone)),
    locale: z.enum(LOCALES),
  }),
);
export type ProfileInput = z.infer<typeof ProfileInput>;

export const Profile = z.object({
  characterType: z.enum(CHARACTERS),
  characterName: z.string(),
  characterColor: z.enum(COLORS),
  aiConsent: z.boolean(),
  voiceConsent: z.boolean(),
  remindersEnabled: z.boolean(),
  theme: z.enum(THEMES),
  timezone: z.string(),
  locale: z.enum(LOCALES),
});
export type Profile = z.infer<typeof Profile>;
export const ProfileResponse = z.object({
  profile: z.nullable(Profile),
  user: z.object({
    email: z.nullable(z.string()),
    isGuest: z.boolean(),
    ageConfirmed: z.boolean(),
  }),
});
export type ProfileResponse = z.infer<typeof ProfileResponse>;

export const CheckinInput = z.object({
  habitId: z.uuid(),
  localDate: date,
  checkedAt: z.iso.datetime(),
});
export type CheckinInput = z.infer<typeof CheckinInput>;

export const Checkin = z.object({ id: z.string(), habitId: z.string(), localDate: date });

/** Something done besides the habits, confirmed by the user. The rules engine gives its XP. */
export const EXTRA_LABEL_MAX = 40;
export const ExtraInput = z.object({
  /** Sent by the app, so the same request twice saves one extra. */
  id: z.optional(z.uuid()),
  label: required(EXTRA_LABEL_MAX),
  localDate: date,
  checkedAt: z.iso.datetime(),
});
export type ExtraInput = z.infer<typeof ExtraInput>;
export const Extra = z.object({ id: z.string(), label: z.string(), localDate: date });
export type Extra = z.infer<typeof Extra>;
const PlanItemSchema = z.object({ id: z.string(), perWeek: z.optional(z.number()) });

export const GameResponse = z.object({
  today: date,
  state: z.object({
    seasonNumber: z.number(),
    xp: z.number(),
    level: z.number(),
    streak: z.number(),
    bestStreak: z.number(),
    freezes: z.number(),
    mapStage: z.number(),
    comebackPending: z.boolean(),
  }),
  badges: z.array(z.object({ key: z.string(), earnedOn: date })),
  habits: z.array(Habit),
  /** Today's and yesterday's plans and check-ins. */
  days: z.array(
    z.object({
      date,
      plan: z.array(PlanItemSchema),
      checkins: z.array(Checkin),
      /** Optional: servers before 16 Dec 2026 do not send it. */
      extras: z.optional(z.array(Extra)),
    }),
  ),
  /** The season so far, for the heatmap: 0 = none, 1 = some, 2 = all. */
  heatmap: z.array(z.object({ date, level: z.number() })),
  newBadges: z.array(z.string()),
});
export type GameResponse = z.infer<typeof GameResponse>;

export const Chapter = z.object({
  id: z.string(),
  seasonNumber: z.number(),
  weekNumber: z.number(),
  title: z.string(),
  body: z.string(),
  cliffhanger: z.string(),
  source: z.enum(['ai', 'template']),
  createdAt: z.string(),
});
export type Chapter = z.infer<typeof Chapter>;
export const ChaptersResponse = z.object({ chapters: z.array(Chapter) });
export const ReportInput = z.object({ reason: z.enum(REPORT_REASONS) });

export const IdeasInput = z.object({ goal: required(200) });
export const HabitIdea = z.object({
  name: required(HABIT_NAME_MAX),
  cue: required(CUE_MAX),
  size: required(40),
  schedule: ScheduleSchema,
});
export type HabitIdea = z.infer<typeof HabitIdea>;
export const IdeasResponse = z.object({
  kind: z.enum(['ideas', 'health', 'serious', 'unavailable']),
  ideas: z.array(HabitIdea),
});
export type IdeasResponse = z.infer<typeof IdeasResponse>;

export const VoiceResponse = z.object({
  transcript: z.string(),
  suggestions: z.array(z.object({ habitId: z.string(), localDate: date })),
  /** Things done besides the habits; nothing is saved before the user confirms. */
  extras: z.optional(z.array(z.object({ label: z.string(), localDate: date }))),
});
export type VoiceResponse = z.infer<typeof VoiceResponse>;

export const GuestInput = z.object({ ageConfirmed: z.literal(true) });
/** Username "demo", password "demo": a fresh private journey with sample data, never a shared account. */
export const DEMO = 'demo';
export const DemoInput = z.object({
  username: z.literal(DEMO),
  password: z.literal(DEMO),
  ageConfirmed: z.literal(true),
  locale: z.enum(LOCALES),
});
export const UpgradeInput = z.object({
  /** The guest session's cookie header, kept by the app while the new account signs in. */
  guestCookie: z.string().check(z.maxLength(4000)),
  keep: z.optional(z.enum(['guest', 'account'])),
});

export const ERROR_CODES = [
  'NOT_FOUND',
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'AGE_REQUIRED',
  'CONSENT_REQUIRED',
  'RATE_LIMITED',
  'HABIT_LIMIT',
  'EXTRA_LIMIT',
  'EXTRA_NOT_ALLOWED',
  'NOT_PLANNED',
  'WRONG_DAY',
  'CHOOSE_JOURNEY',
  'EMPTY_TRANSCRIPT',
  'AUDIO_INVALID',
  'AUDIO_TOO_LONG',
  'AI_FAILED',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
export const ApiErrorBody = z.object({ error: z.object({ code: z.string() }) });

export const AUDIO_MAX_SECONDS = 30;
export const AUDIO_MAX_BYTES = 2_000_000;
export const MIN_PASSWORD_LENGTH = 10;
