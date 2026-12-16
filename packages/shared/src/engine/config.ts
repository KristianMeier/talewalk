/** Every number in the game (SPEC 4.2). A season keeps the rules version it started with. */
export type EngineConfig = {
  version: number;
  xpPerCheckin: number;
  allDoneBonus: number;
  /** Level n needs `levelStep * n` XP to reach level n + 1. */
  levelStep: number;
  stages: number;
  freezeEveryDays: number;
  maxFreezes: number;
  comebackMultiplier: number;
  /** XP for an extra activity the user confirmed (not a habit). Only XP: no stage, streak or badge count. */
  xpPerExtra: number;
  maxExtrasPerDay: number;
};

export const RULES: Record<number, EngineConfig> = {
  1: {
    version: 1,
    xpPerCheckin: 10,
    allDoneBonus: 15,
    levelStep: 50,
    stages: 66,
    freezeEveryDays: 7,
    maxFreezes: 2,
    comebackMultiplier: 2,
    // Added 16 Dec 2026, before any extra existed: no stored history changes.
    xpPerExtra: 5,
    maxExtrasPerDay: 3,
  },
};

export const CURRENT_RULES = 1;
export const MAX_ACTIVE_HABITS = 5;
export const MAX_CHECKIN_AGE_MS = 7 * 24 * 3600 * 1000;
/** Phones run a little fast; more than this in the future is refused. */
export const CLOCK_SKEW_MS = 5 * 60 * 1000;

export function rulesFor(version: number | undefined): EngineConfig {
  return RULES[version ?? CURRENT_RULES] ?? (RULES[CURRENT_RULES] as EngineConfig);
}
