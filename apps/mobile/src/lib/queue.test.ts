import type { GameResponse } from '@talewalk/shared';
import { ApiError } from './api';
import { enqueue, flush, rollForward, singleFlight, withQueue } from './queue';

const item = (habitId: string, localDate = '2026-11-30') => ({
  habitId,
  localDate,
  checkedAt: '2026-11-30T10:00:00Z',
});
const habit = (id: string) =>
  ({ id, schedule: { type: 'daily' } }) as GameResponse['habits'][number];
const game: GameResponse = {
  today: '2026-11-30',
  state: {
    seasonNumber: 1,
    xp: 0,
    level: 1,
    streak: 0,
    bestStreak: 0,
    freezes: 0,
    mapStage: 0,
    comebackPending: false,
  },
  badges: [],
  heatmap: [],
  newBadges: [],
  habits: [habit('a')],
  days: [
    { date: '2026-11-29', plan: [], checkins: [] },
    { date: '2026-11-30', plan: [{ id: 'a' }], checkins: [] },
  ],
};

test('the same habit and day is queued once', () => {
  expect(enqueue(enqueue([], item('a')), item('a'))).toHaveLength(1);
});

test('shows queued check-ins on top of the server’s answer', () => {
  expect(withQueue(game, [item('a')], game.today).state).toMatchObject({ xp: 25, mapStage: 1 });
});

test('a new day offline gets its plan from the habits', () => {
  const g = rollForward(game, '2026-12-01');
  expect(g.days.map((d) => [d.date, d.plan.length])).toEqual([
    ['2026-11-30', 1],
    ['2026-12-01', 1],
  ]);
  expect(withQueue(game, [item('a', '2026-12-01')], '2026-12-01').state.xp).toBe(25);
  expect(rollForward(game, '2026-11-29')).toBe(game);
});

test('without a connection everything waits', async () => {
  const q = [item('a'), item('b')];
  expect(await flush(q, async () => Promise.reject(new ApiError(0, 'NETWORK')))).toEqual({
    queue: q,
    game: null,
    rejected: 0,
  });
  expect((await flush(q, async () => Promise.reject(new ApiError(500, 'X')))).queue).toEqual(q);
  expect((await flush(q, async () => Promise.reject(new ApiError(401, 'X')))).queue).toEqual(q);
});

test('a refused check-in is dropped and the next one is sent', async () => {
  const send = jest
    .fn()
    .mockRejectedValueOnce(new ApiError(422, 'WRONG_DAY'))
    .mockResolvedValueOnce(game);
  expect(await flush([item('a'), item('b')], send)).toEqual({ queue: [], game, rejected: 1 });
});

test('stops at the first lost connection and keeps the rest in order', async () => {
  const send = jest.fn().mockResolvedValueOnce(game).mockRejectedValue(new ApiError(0, 'NETWORK'));
  const r = await flush([item('a'), item('b'), item('c')], send);
  expect(r.queue.map((x) => x.habitId)).toEqual(['b', 'c']);
});

test('a run with nothing to do does not block the next one', async () => {
  const fn = jest.fn(async () => undefined);
  const flight = singleFlight(fn);
  await flight.run();
  await Promise.all([flight.run(), flight.run()]);
  expect(fn).toHaveBeenCalledTimes(2);
});

test('a failed run does not block the next one', async () => {
  const fn = jest.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
  const flight = singleFlight(fn);
  await expect(flight.run()).rejects.toThrow('x');
  await flight.run();
  expect(fn).toHaveBeenCalledTimes(2);
});
