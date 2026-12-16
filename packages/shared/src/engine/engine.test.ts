import { describe, expect, it } from 'vitest';
import { rulesFor } from './config.js';
import { addDays, dateRange, localDateOf, localHourOf, mondayOf, weekday } from './dates.js';
import {
  applyEvents,
  computeGame,
  type DayEvent,
  INITIAL_STATE,
  lastFinishedWeek,
  levelProgress,
  toEvents,
  weekNumber,
} from './engine.js';
import { checkinProblem, type PlanItem, planFor } from './plan.js';

const MON = '2026-11-02'; // a Monday
const daily = (...ids: string[]): PlanItem[] => ids.map((id) => ({ id }));

/** One character per day from Monday: x = habit a done, . = missed, - = nothing planned. */
function days(pattern: string, opts: { plan?: PlanItem[]; start?: string; open?: boolean } = {}) {
  return [...pattern].map((c, i): DayEvent => ({
    date: addDays(opts.start ?? MON, i),
    plan: c === '-' ? [] : (opts.plan ?? daily('a')),
    checkins: c === 'x' ? [{ habitId: 'a', hour: 12 }] : [],
    closed: !(opts.open && i === pattern.length - 1),
  }));
}
const run = (pattern: string, opts?: Parameters<typeof days>[1]) =>
  applyEvents(INITIAL_STATE, days(pattern, opts));

describe('XP and levels', () => {
  it('gives 10 per habit and 15 when all are done', () => {
    const day = (ids: string[]): DayEvent => ({
      date: MON,
      plan: daily('a', 'b'),
      checkins: ids.map((habitId) => ({ habitId })),
      closed: false,
    });
    expect(applyEvents(INITIAL_STATE, [day(['a'])]).xp).toBe(10);
    expect(applyEvents(INITIAL_STATE, [day(['a', 'b'])]).xp).toBe(35);
  });
  it('ignores the same habit twice and habits that are not planned', () => {
    const s = applyEvents(INITIAL_STATE, [
      {
        date: MON,
        plan: daily('a', 'b'),
        checkins: ['a', 'a', 'x'].map((habitId) => ({ habitId })),
        closed: false,
      },
    ]);
    expect(s.xp).toBe(10);
    expect(s.checkinCount).toBe(1);
  });
  it('flexible habits are not needed for the bonus, and give none alone', () => {
    const flex = { id: 'f', perWeek: 2 };
    const at = (plan: PlanItem[], ids: string[]) =>
      applyEvents(INITIAL_STATE, [
        { date: MON, plan, checkins: ids.map((habitId) => ({ habitId })), closed: false },
      ]).xp;
    expect(at([{ id: 'a' }, flex], ['a'])).toBe(25);
    expect(at([flex], ['f'])).toBe(10);
  });
  it('level n needs 50·n', () => {
    expect(levelProgress(0)).toEqual({ level: 1, into: 0, needed: 50 });
    expect(levelProgress(49).level).toBe(1);
    expect(levelProgress(50)).toEqual({ level: 2, into: 0, needed: 100 });
    expect(levelProgress(149).level).toBe(2);
    expect(levelProgress(150).level).toBe(3);
  });
});

describe('map', () => {
  it('moves one stage per active day, whatever the number of check-ins', () => {
    const s = applyEvents(INITIAL_STATE, [
      {
        date: MON,
        plan: daily('a', 'b'),
        checkins: [{ habitId: 'a' }, { habitId: 'b' }],
        closed: true,
      },
    ]);
    expect(s.mapStage).toBe(1);
    expect(run('x.x').mapStage).toBe(2);
  });
  it('season 2 starts on the next active day after stage 66 and keeps level and XP', () => {
    const done = run('x'.repeat(66));
    expect([done.seasonNumber, done.mapStage]).toEqual([1, 66]);
    expect(done.badges.season_done).toBe(addDays(MON, 65));
    const next = run('x'.repeat(67));
    expect([next.seasonNumber, next.mapStage]).toEqual([2, 1]);
    expect(next.xp).toBe(done.xp + 25);
    expect(next.seasons.map((x) => x.number)).toEqual([1, 2]);
    expect(next.seasonStartedOn).toBe(addDays(MON, 66));
  });
  it('a season keeps its own rules version', () => {
    const custom = (season: number) => ({
      ...rulesFor(1),
      stages: 2,
      xpPerCheckin: season === 1 ? 10 : 100,
    });
    const s = applyEvents(INITIAL_STATE, days('xxx'), custom);
    expect(s.xp).toBe(25 + 25 + 115);
  });
});

describe('streak, neutral days and freezes', () => {
  it('counts active days and restarts after a miss', () => {
    expect(run('xxx').streak).toBe(3);
    const s = run('xxx.');
    expect([s.streak, s.bestStreak]).toEqual([0, 3]);
  });
  it('days without planned habits neither count nor break', () => {
    expect(run('xx--x').streak).toBe(3);
  });
  it('today is never missed while it is open', () => {
    expect(run('xx.', { open: true }).streak).toBe(2);
  });
  it('earns a freeze per 7 days, at most 2, and uses it on a miss', () => {
    expect(run('x'.repeat(7)).freezes).toBe(1);
    expect(run('x'.repeat(28)).freezes).toBe(2);
    const s = run(`${'x'.repeat(7)}.x`);
    expect([s.streak, s.freezes, s.comebackPending]).toEqual([8, 0, false]);
    expect(s.freezeDates).toEqual([addDays(MON, 7)]);
  });
  it('gives the freeze back when the day is checked off afterwards', () => {
    const before = days(`${'x'.repeat(7)}.`);
    expect(applyEvents(INITIAL_STATE, before).freezes).toBe(0);
    expect(applyEvents(INITIAL_STATE, days('x'.repeat(8))).freezes).toBe(1);
  });
});

describe('comeback quest', () => {
  it('doubles the first habit of the comeback day only', () => {
    const plan = daily('a', 'b');
    const s = applyEvents(INITIAL_STATE, [
      { date: MON, plan, checkins: [], closed: true },
      {
        date: addDays(MON, 1),
        plan,
        checkins: [{ habitId: 'a' }, { habitId: 'b' }],
        closed: false,
      },
    ]);
    expect(s.xp).toBe(20 + 10 + 15);
    expect([s.comebacks, s.comebackPending, s.streak]).toEqual([1, false, 1]);
    expect(s.badges.comeback).toBe(addDays(MON, 1));
  });
  it('is offered after a miss and recalculated when yesterday is filled in', () => {
    expect(run('x.', {}).comebackPending).toBe(true);
    expect(run('x.x').xp).toBe(25 + 35);
    expect(run('xxx').xp).toBe(75);
  });
});

describe('x times a week', () => {
  const plan: PlanItem[] = [{ id: 'a', perWeek: 3 }];
  it('is not judged before the week is over', () => {
    expect(run('x.....', { plan }).streak).toBe(1);
    expect(run('x......', { plan, open: true }).streak).toBe(1);
  });
  it('counts one miss when the target is not reached', () => {
    const s = run('x......', { plan });
    expect([s.streak, s.comebackPending]).toEqual([0, true]);
  });
  it('keeps the streak when the target is reached', () => {
    expect(run('x.x.x..', { plan }).streak).toBe(3);
  });
  it('asks less in a week that started late', () => {
    expect(run('xx', { plan, start: addDays(MON, 5) }).streak).toBe(2);
  });
  it('does not break a week with daily habits', () => {
    expect(run('xxxxxxx', { plan: [{ id: 'a' }, { id: 'f', perWeek: 3 }] }).streak).toBe(7);
  });
  it('a new week starts from zero', () => {
    expect(run('xxx....x......', { plan }).comebackPending).toBe(true);
  });
});

describe('badges', () => {
  it('first step, week, fortnight, month, halfway', () => {
    const s = run('x'.repeat(33));
    expect(s.badges).toMatchObject({
      first_step: MON,
      week_1: addDays(MON, 6),
      fortnight: addDays(MON, 13),
      month: addDays(MON, 29),
      halfway: addDays(MON, 32),
    });
  });
  it('perfect days, level 5 and 100 check-ins', () => {
    expect(run('x'.repeat(7)).badges).toMatchObject({
      perfect_day: MON,
      perfect_7: addDays(MON, 6),
    });
    expect(run('x'.repeat(19)).badges.level_5).toBeUndefined();
    expect(run('x'.repeat(20)).badges.level_5).toBe(addDays(MON, 19));
    expect(run('x'.repeat(100)).badges.hundred).toBe(addDays(MON, 99));
  });
  it('early bird needs 10 check-ins before 9', () => {
    const early = (n: number, hour: number | undefined) =>
      applyEvents(
        INITIAL_STATE,
        days('x'.repeat(n)).map((d) => ({
          ...d,
          checkins: [{ habitId: 'a', ...(hour === undefined ? {} : { hour }) }],
        })),
      ).badges.early_bird;
    expect(early(9, 8)).toBeUndefined();
    expect(early(10, 8)).toBeDefined();
    expect(early(10, 9)).toBeUndefined();
    expect(early(10, undefined)).toBeUndefined();
  });
});

describe('purity and history', () => {
  it('does not change its input and is deterministic, in any event order', () => {
    const frozen = JSON.stringify(INITIAL_STATE);
    const events = days('xx.xx');
    const a = applyEvents(INITIAL_STATE, events);
    const b = applyEvents(INITIAL_STATE, [...events].reverse());
    expect(a).toEqual(b);
    expect(JSON.stringify(INITIAL_STATE)).toBe(frozen);
  });
  it('can be applied in two steps', () => {
    const e = days('xx.xxxx.xx');
    expect(applyEvents(applyEvents(INITIAL_STATE, e.slice(0, 4)), e.slice(4))).toEqual(
      applyEvents(INITIAL_STATE, e),
    );
  });
  it('undo is the same as never having checked off', () => {
    const plans = dateRange(MON, addDays(MON, 2)).map((date) => ({ date, items: daily('a') }));
    const c = (date: string) => ({ habitId: 'a', date, checkedAt: 1 });
    const today = addDays(MON, 2);
    expect(computeGame({ plans, checkins: [c(MON)] }, today)).toEqual(
      computeGame({ plans, checkins: [c(MON), c(today)].slice(0, 1) }, today),
    );
  });
  it('keeps a changed or archived habit in the past', () => {
    const plans = [
      { date: MON, items: daily('a') },
      { date: addDays(MON, 1), items: daily('b') },
    ];
    const checkins = [
      { habitId: 'a', date: MON, checkedAt: 1 },
      { habitId: 'b', date: addDays(MON, 1), checkedAt: 2 },
    ];
    expect(computeGame({ plans, checkins }, addDays(MON, 1))).toMatchObject({ streak: 2, xp: 50 });
  });
  it('orders check-ins by time and leaves gaps neutral; nothing gives the initial state', () => {
    const e = toEvents(
      {
        plans: [
          { date: MON, items: daily('a', 'b') },
          { date: addDays(MON, 2), items: daily('a') },
        ],
        checkins: [
          { habitId: 'b', date: MON, checkedAt: 2 },
          { habitId: 'a', date: MON, checkedAt: 1, hour: 8 },
        ],
      },
      addDays(MON, 2),
    );
    expect(e.map((d) => [d.plan.length, d.closed])).toEqual([
      [2, true],
      [0, true],
      [1, false],
    ]);
    expect(e[0]?.checkins).toEqual([{ habitId: 'a', hour: 8 }, { habitId: 'b' }]);
    expect(computeGame({ plans: [], checkins: [] }, MON)).toEqual(INITIAL_STATE);
  });
  it('numbers weeks Monday–Sunday within the season', () => {
    expect(weekNumber('2026-11-04', '2026-11-08')).toBe(1);
    expect(weekNumber('2026-11-04', '2026-11-09')).toBe(2);
    expect(lastFinishedWeek('2026-11-09')).toBe('2026-11-02');
    expect(lastFinishedWeek('2026-11-15')).toBe('2026-11-02');
  });
});

describe('plans', () => {
  const h = (
    id: string,
    schedule: Parameters<typeof planFor>[1][number]['schedule'],
    archived = false,
  ) => ({ id, schedule, archived });
  it('follows the schedule and leaves archived habits out', () => {
    const habits = [
      h('d', { type: 'daily' }),
      h('w', { type: 'weekdays', days: [1, 3] }),
      h('p', { type: 'perWeek', times: 2 }),
      h('x', { type: 'daily' }, true),
    ];
    expect(planFor(MON, habits)).toEqual([{ id: 'd' }, { id: 'w' }, { id: 'p', perWeek: 2 }]);
    expect(planFor(addDays(MON, 1), habits)).toEqual([{ id: 'd' }, { id: 'p', perWeek: 2 }]);
  });
});

describe('check-in time rules (offline queue)', () => {
  const tz = 'Europe/Copenhagen';
  const now = new Date('2026-11-10T12:00:00Z');
  const at = (iso: string, date: string) => checkinProblem(date, new Date(iso), tz, now);
  it('accepts the day of the timestamp and the day before', () => {
    expect(at('2026-11-10T11:00:00Z', '2026-11-10')).toBeNull();
    expect(at('2026-11-10T11:00:00Z', '2026-11-09')).toBeNull();
    expect(at('2026-11-10T11:00:00Z', '2026-11-08')).toBe('wrong_day');
    expect(at('2026-11-10T11:00:00Z', '2026-11-11')).toBe('wrong_day');
  });
  it('accepts a queue from days without network, at most 7 days old', () => {
    expect(at('2026-11-06T11:00:00Z', '2026-11-06')).toBeNull();
    expect(at('2026-11-03T12:00:00Z', '2026-11-03')).toBeNull();
    expect(at('2026-11-03T11:59:59Z', '2026-11-03')).toBe('too_old');
  });
  it('refuses the future beyond a little clock skew', () => {
    expect(at('2026-11-10T12:04:00Z', '2026-11-10')).toBeNull();
    expect(at('2026-11-10T12:06:00Z', '2026-11-10')).toBe('future');
  });
});

describe('time zones and daylight saving', () => {
  it('uses the user’s own date', () => {
    const t = new Date('2026-11-09T23:30:00Z');
    expect(localDateOf(t, 'Europe/Copenhagen')).toBe('2026-11-10');
    expect(localDateOf(t, 'America/New_York')).toBe('2026-11-09');
    expect(localHourOf(t, 'Europe/Copenhagen')).toBe(0);
  });
  it('handles both DST changes in Denmark', () => {
    // 29 Mar 2026: 01:59 CET → 03:00 CEST. 25 Oct 2026: 02:59 CEST → 02:00 CET.
    expect(localHourOf(new Date('2026-03-29T01:00:00Z'), 'Europe/Copenhagen')).toBe(3);
    expect(localDateOf(new Date('2026-03-29T21:59:00Z'), 'Europe/Copenhagen')).toBe('2026-03-29');
    expect(localDateOf(new Date('2026-10-25T22:59:00Z'), 'Europe/Copenhagen')).toBe('2026-10-25');
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(run('x'.repeat(5), { start: '2026-03-27' }).streak).toBe(5);
    expect(run('x'.repeat(5), { start: '2026-10-23' }).streak).toBe(5);
  });
  it('knows weekdays across the new year', () => {
    expect(weekday('2026-11-08')).toBe(7);
    expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  });
});

describe('extra activities', () => {
  const day = (date: string, extras: number, checkins: string[] = []): DayEvent => ({
    date,
    plan: daily('a'),
    checkins: checkins.map((habitId) => ({ habitId })),
    extras,
    closed: false,
  });
  it('give 5 XP each, at most 3 a day', () => {
    expect(applyEvents(INITIAL_STATE, [day(MON, 1)]).xp).toBe(5);
    expect(applyEvents(INITIAL_STATE, [day(MON, 3)]).xp).toBe(15);
    expect(applyEvents(INITIAL_STATE, [day(MON, 9)]).xp).toBe(15);
    expect(applyEvents(INITIAL_STATE, [day(MON, 2, ['a'])]).xp).toBe(10 + 15 + 10);
  });
  it('move nothing on the map and keep no streak; a missed day is still missed', () => {
    const s = applyEvents(INITIAL_STATE, [
      { ...day(MON, 3), closed: true },
      day(addDays(MON, 1), 0, ['a']),
    ]);
    expect([s.mapStage, s.streak, s.checkinCount, s.comebacks]).toEqual([1, 1, 1, 1]);
    expect(s.badges.first_step).toBe(addDays(MON, 1));
  });
  it('can raise the level', () => {
    const many = dateRange(MON, addDays(MON, 3)).map((d) => day(d, 3));
    const s = applyEvents(INITIAL_STATE, many);
    expect([s.xp, s.level]).toEqual([60, 2]);
  });
  it('come from the history, counted per day', () => {
    const s = computeGame(
      {
        plans: [],
        checkins: [],
        extras: [{ date: MON }, { date: MON }, { date: addDays(MON, 2) }],
      },
      addDays(MON, 3),
    );
    expect(s.xp).toBe(15);
    expect(toEvents({ plans: [], checkins: [], extras: [{ date: MON }] }, MON)[0]?.extras).toBe(1);
  });
  it('a day without extras is the same as before', () => {
    expect(toEvents({ plans: [{ date: MON, items: daily('a') }], checkins: [] }, MON)[0]).toEqual({
      date: MON,
      plan: daily('a'),
      checkins: [],
      closed: false,
    });
  });
});
