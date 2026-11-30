import { describe, expect, it } from 'vitest';
import type { GameResponse } from '../schemas.js';
import { computeGame } from './engine.js';
import { previewCheckin } from './preview.js';

const today = '2026-11-03';
const base = (over: Partial<GameResponse['state']> = {}): GameResponse => ({
  today,
  state: {
    seasonNumber: 1,
    xp: 0,
    level: 1,
    streak: 0,
    bestStreak: 0,
    freezes: 0,
    mapStage: 0,
    comebackPending: false,
    ...over,
  },
  badges: [],
  habits: [],
  heatmap: [],
  newBadges: [],
  days: ['2026-11-02', today].map((date) => ({
    date,
    plan: [{ id: 'a' }, { id: 'b' }, { id: 'f', perWeek: 2 }],
    checkins: [],
  })),
});

describe('previewCheckin agrees with the engine', () => {
  it.each([[['a']], [['a', 'b']], [['b', 'f', 'a']], [['f']]])('%o', (ids) => {
    const g = ids.reduce((x, id) => previewCheckin(x, id, today), base());
    const s = computeGame(
      {
        plans: [{ date: today, items: base().days[1]?.plan ?? [] }],
        checkins: ids.map((habitId, i) => ({ habitId, date: today, checkedAt: i })),
      },
      today,
    );
    expect([g.state.xp, g.state.mapStage, g.state.streak, g.state.level]).toEqual([
      s.xp,
      s.mapStage,
      s.streak,
      s.level,
    ]);
  });
  it('doubles the comeback habit, only today', () => {
    expect(previewCheckin(base({ comebackPending: true }), 'a', today).state).toMatchObject({
      xp: 20,
      comebackPending: false,
    });
    expect(previewCheckin(base({ comebackPending: true }), 'a', '2026-11-02').state).toMatchObject({
      xp: 10,
      comebackPending: true,
    });
  });
  it('starts a new season after the last stage and ignores repeats', () => {
    const g = previewCheckin(base({ mapStage: 66 }), 'a', today);
    expect(g.state.mapStage).toBe(1);
    expect(previewCheckin(g, 'a', today)).toBe(g);
    expect(previewCheckin(g, 'a', '2020-01-01')).toBe(g);
  });
});
