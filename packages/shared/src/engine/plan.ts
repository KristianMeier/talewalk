import { CLOCK_SKEW_MS, MAX_CHECKIN_AGE_MS } from './config.js';
import { addDays, localDateOf, weekday } from './dates.js';

export type Schedule =
  | { type: 'daily' }
  /** 1 = Monday … 7 = Sunday. */
  | { type: 'weekdays'; days: number[] }
  | { type: 'perWeek'; times: number };

/** One habit in a stored day plan. `perWeek` = flexible: it never makes the day a planned day. */
export type PlanItem = { id: string; perWeek?: number };

export type PlannedHabit = { id: string; schedule: Schedule; archived: boolean };

export function planFor(date: string, habits: PlannedHabit[]): PlanItem[] {
  return habits.flatMap((h): PlanItem[] => {
    if (h.archived) return [];
    if (h.schedule.type === 'daily') return [{ id: h.id }];
    if (h.schedule.type === 'perWeek') return [{ id: h.id, perWeek: h.schedule.times }];
    return h.schedule.days.includes(weekday(date)) ? [{ id: h.id }] : [];
  });
}

export type CheckinProblem = 'too_old' | 'future' | 'wrong_day';

/**
 * A check-in is for the day of the phone's timestamp or the day before, and the timestamp is at
 * most 7 days old (so an offline queue is accepted, but history cannot be rewritten).
 */
export function checkinProblem(
  localDate: string,
  checkedAt: Date,
  timeZone: string,
  now: Date,
): CheckinProblem | null {
  const age = now.getTime() - checkedAt.getTime();
  if (age > MAX_CHECKIN_AGE_MS) return 'too_old';
  if (age < -CLOCK_SKEW_MS) return 'future';
  const day = localDateOf(checkedAt, timeZone);
  return localDate === day || localDate === addDays(day, -1) ? null : 'wrong_day';
}
