import type { CheckinInput, GameResponse } from '@talewalk/shared';
import { planFor, previewCheckin } from '@talewalk/shared';
import { ApiError } from './api';

/** Check-ins waiting to be sent, oldest first. */
export type Queue = CheckinInput[];

export const sameCheckin = (a: CheckinInput, b: { habitId: string; localDate: string }) =>
  a.habitId === b.habitId && a.localDate === b.localDate;

export const enqueue = (q: Queue, item: CheckinInput): Queue =>
  q.some((x) => sameCheckin(x, item)) ? q : [...q, item];

/** The server's last answer moved on to today, when the app is opened on a new day offline. */
export function rollForward(game: GameResponse, today: string): GameResponse {
  if (today <= game.today) return game;
  const habits = game.habits.map((h) => ({ id: h.id, schedule: h.schedule, archived: false }));
  const prev = new Date(`${today}T00:00:00Z`);
  prev.setUTCDate(prev.getUTCDate() - 1);
  return {
    ...game,
    today,
    newBadges: [],
    days: [prev.toISOString().slice(0, 10), today].map(
      (date) =>
        game.days.find((d) => d.date === date) ?? {
          date,
          plan: planFor(date, habits),
          checkins: [],
        },
    ),
  };
}

/** What the user sees: the server's answer plus everything still in the queue. */
export const withQueue = (game: GameResponse, q: Queue, today: string): GameResponse =>
  q.reduce((g, c) => previewCheckin(g, c.habitId, c.localDate), rollForward(game, today));

export type FlushResult = { queue: Queue; game: GameResponse | null; rejected: number };

/**
 * Sends the queue in order. Without a connection (or when the server is down) the rest waits; a
 * check-in the server refuses is dropped, or it would block the queue forever.
 */
export async function flush(
  q: Queue,
  send: (c: CheckinInput) => Promise<GameResponse>,
): Promise<FlushResult> {
  let queue = q;
  let game: GameResponse | null = null;
  let rejected = 0;
  for (const item of q) {
    try {
      game = await send(item);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const refused = status >= 400 && status < 500 && ![401, 403, 408, 429].includes(status);
      if (!refused) break;
      rejected += 1;
    }
    queue = queue.filter((x) => x !== item);
  }
  return { queue, game, rejected };
}

/**
 * Parallel calls share one run. The run starts in a later tick: an async function that finishes at
 * once would otherwise clear the marker before it is set, and nothing would ever run again.
 */
export function singleFlight(fn: () => Promise<void>): {
  run: () => Promise<void>;
  settled: () => Promise<void>;
} {
  let current: Promise<void> | null = null;
  return {
    run() {
      current ??= Promise.resolve()
        .then(fn)
        .finally(() => {
          current = null;
        });
      return current;
    },
    settled: () => current ?? Promise.resolve(),
  };
}
