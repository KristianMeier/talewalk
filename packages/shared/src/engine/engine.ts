import { type EngineConfig, rulesFor } from './config.js';
import { addDays, dateRange, daysBetween, mondayOf, weekday } from './dates.js';
import type { PlanItem } from './plan.js';

/** One local day. `closed` = the day is over, so it can count as missed. */
export type DayEvent = {
  date: string;
  plan: PlanItem[];
  /** In the order they were checked off. `hour` = local hour, only when done on the same day. */
  checkins: { habitId: string; hour?: number }[];
  /** Extra activities the user confirmed that day (not habits). Only XP, at most maxExtrasPerDay. */
  extras?: number;
  closed: boolean;
};

export const BADGES = [
  'first_step',
  'week_1',
  'fortnight',
  'month',
  'comeback',
  'halfway',
  'season_done',
  'early_bird',
  'perfect_day',
  'perfect_7',
  'hundred',
  'level_5',
] as const;
export type BadgeKey = (typeof BADGES)[number];

export type GameState = {
  seasonNumber: number;
  seasonStartedOn: string | null;
  seasons: { number: number; startedOn: string }[];
  xp: number;
  level: number;
  streak: number;
  bestStreak: number;
  freezes: number;
  mapStage: number;
  comebackPending: boolean;
  comebacks: number;
  checkinCount: number;
  earlyCheckins: number;
  perfectDays: number;
  badges: Partial<Record<BadgeKey, string>>;
  /** Dates where a freeze was used, and where a comeback was completed (for the chapter). */
  freezeDates: string[];
  comebackDates: string[];
  /** Dates where a stage was reached (for the chapter and the heatmap). */
  stageDates: string[];
  /** The running week, for flexible habits. */
  week: {
    monday: string;
    fixedDays: number;
    done: Record<string, number>;
    targets: Record<string, { times: number; days: number }>;
  } | null;
};

export const INITIAL_STATE: GameState = {
  seasonNumber: 1,
  seasonStartedOn: null,
  seasons: [],
  xp: 0,
  level: 1,
  streak: 0,
  bestStreak: 0,
  freezes: 0,
  mapStage: 0,
  comebackPending: false,
  comebacks: 0,
  checkinCount: 0,
  earlyCheckins: 0,
  perfectDays: 0,
  badges: {},
  freezeDates: [],
  comebackDates: [],
  stageDates: [],
  week: null,
};

export type LevelProgress = { level: number; into: number; needed: number };

/** Level n needs `levelStep * n` XP to reach level n + 1. */
export function levelProgress(
  xp: number,
  config: EngineConfig = rulesFor(undefined),
): LevelProgress {
  let level = 1;
  let into = xp;
  while (into >= config.levelStep * level) {
    into -= config.levelStep * level;
    level += 1;
  }
  return { level, into, needed: config.levelStep * level };
}

/** A missed day: use a freeze, or restart the streak and offer a comeback quest. */
function miss(s: GameState, date: string): void {
  if (s.freezes > 0) {
    s.freezes -= 1;
    s.freezeDates.push(date);
    return;
  }
  s.streak = 0;
  s.comebackPending = true;
}

function award(s: GameState, config: EngineConfig, date: string): void {
  const rules: [BadgeKey, boolean][] = [
    ['first_step', s.checkinCount >= 1],
    ['week_1', s.streak >= 7],
    ['fortnight', s.streak >= 14],
    ['month', s.streak >= 30],
    ['comeback', s.comebacks >= 1],
    ['halfway', s.mapStage >= Math.ceil(config.stages / 2)],
    ['season_done', s.mapStage >= config.stages],
    ['early_bird', s.earlyCheckins >= 10],
    ['perfect_day', s.perfectDays >= 1],
    ['perfect_7', s.perfectDays >= 7],
    ['hundred', s.checkinCount >= 100],
    ['level_5', s.level >= 5],
  ];
  for (const [key, earned] of rules) if (earned && !s.badges[key]) s.badges[key] = date;
}

function applyDay(s: GameState, e: DayEvent, configOf: (season: number) => EngineConfig): void {
  const monday = mondayOf(e.date);
  if (s.week?.monday !== monday) s.week = { monday, fixedDays: 0, done: {}, targets: {} };
  const week = s.week;

  const fixed = e.plan.filter((p) => p.perWeek === undefined);
  const planned = new Set(e.plan.map((p) => p.id));
  const seen = new Set<string>();
  const checkins = e.checkins.filter(
    (c) => planned.has(c.habitId) && !seen.has(c.habitId) && seen.add(c.habitId),
  );

  if (fixed.length) week.fixedDays += 1;
  for (const p of e.plan) {
    if (p.perWeek === undefined) continue;
    week.targets[p.id] = { times: p.perWeek, days: (week.targets[p.id]?.days ?? 0) + 1 };
  }

  if (checkins.length) {
    // A finished season is followed by the next one on the next active day.
    if (s.seasonStartedOn === null || s.mapStage >= configOf(s.seasonNumber).stages) {
      if (s.seasonStartedOn !== null) s.seasonNumber += 1;
      s.seasonStartedOn = e.date;
      s.mapStage = 0;
      s.seasons.push({ number: s.seasonNumber, startedOn: e.date });
    }
    const config = configOf(s.seasonNumber);
    s.mapStage += 1;
    s.stageDates.push(e.date);
    s.streak += 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    if (s.streak % config.freezeEveryDays === 0) {
      s.freezes = Math.min(config.maxFreezes, s.freezes + 1);
    }
    checkins.forEach((c, i) => {
      const comeback = i === 0 && s.comebackPending;
      s.xp += config.xpPerCheckin * (comeback ? config.comebackMultiplier : 1);
      if (comeback) {
        s.comebacks += 1;
        s.comebackDates.push(e.date);
        s.comebackPending = false;
      }
      s.checkinCount += 1;
      if (c.hour !== undefined && c.hour < 9) s.earlyCheckins += 1;
      week.done[c.habitId] = (week.done[c.habitId] ?? 0) + 1;
    });
    if (fixed.length && fixed.every((p) => seen.has(p.id))) {
      s.xp += config.allDoneBonus;
      s.perfectDays += 1;
    }
    s.level = levelProgress(s.xp, config).level;
    award(s, config, e.date);
  } else if (e.closed && fixed.length) {
    miss(s, e.date);
  }

  const extras = Math.min(e.extras ?? 0, configOf(s.seasonNumber).maxExtrasPerDay);
  if (extras > 0) {
    const config = configOf(s.seasonNumber);
    s.xp += extras * config.xpPerExtra;
    s.level = levelProgress(s.xp, config).level;
    award(s, config, e.date);
  }

  // "x times a week" is judged when the week is over, and only for weeks made of flexible habits
  // alone: then missing every target counts as one missed day.
  if (e.closed && weekday(e.date) === 7 && week.fixedDays === 0) {
    const targets = Object.entries(week.targets);
    const reached = ([id, t]: (typeof targets)[number]) =>
      (week.done[id] ?? 0) >= Math.min(t.times, t.days);
    if (targets.length && !targets.some(reached)) miss(s, e.date);
  }
}

/** Pure and deterministic: the same state and events always give the same new state. */
export function applyEvents(
  state: GameState,
  events: DayEvent[],
  config: EngineConfig | ((season: number) => EngineConfig) = rulesFor(undefined),
): GameState {
  const s = JSON.parse(JSON.stringify(state)) as GameState;
  const configOf = typeof config === 'function' ? config : () => config;
  for (const e of [...events].sort((a, b) => (a.date < b.date ? -1 : 1))) applyDay(s, e, configOf);
  return s;
}

export type History = {
  plans: { date: string; items: PlanItem[] }[];
  checkins: { habitId: string; date: string; checkedAt: number; hour?: number }[];
  extras?: { date: string }[];
};

/** The history as one event per day, from the first day to today (which is still open). */
export function toEvents(history: History, today: string): DayEvent[] {
  const extras = history.extras ?? [];
  const dates = [
    ...history.plans.map((p) => p.date),
    ...history.checkins.map((c) => c.date),
    ...extras.map((x) => x.date),
  ]
    .filter((d) => d <= today)
    .sort();
  const first = dates[0];
  if (!first) return [];
  const plans = new Map(history.plans.map((p) => [p.date, p.items]));
  return dateRange(first, today).map((date) => {
    const n = extras.filter((x) => x.date === date).length;
    return {
      date,
      plan: plans.get(date) ?? [],
      checkins: history.checkins
        .filter((c) => c.date === date)
        .sort((a, b) => a.checkedAt - b.checkedAt || (a.habitId < b.habitId ? -1 : 1))
        .map((c) => ({ habitId: c.habitId, ...(c.hour === undefined ? {} : { hour: c.hour }) })),
      ...(n ? { extras: n } : {}),
      closed: date < today,
    };
  });
}

/** The whole game state from the stored history. */
export function computeGame(
  history: History,
  today: string,
  config: EngineConfig | ((season: number) => EngineConfig) = rulesFor(undefined),
): GameState {
  return applyEvents(INITIAL_STATE, toEvents(history, today), config);
}

/** The chapter's number within its season: weeks run Monday–Sunday. */
export function weekNumber(seasonStartedOn: string, date: string): number {
  return Math.floor(daysBetween(mondayOf(seasonStartedOn), mondayOf(date)) / 7) + 1;
}

/** The Monday of the week the newest chapter is about (the last finished week). */
export const lastFinishedWeek = (today: string): string => addDays(mondayOf(today), -7);
