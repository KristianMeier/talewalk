import type { GameResponse } from '../schemas.js';
import { rulesFor } from './config.js';
import { levelProgress } from './engine.js';

/**
 * What a check-in looks like before the server has answered (animation and offline). The server
 * recomputes everything; these numbers are never sent.
 */
export function previewCheckin(
  game: GameResponse,
  habitId: string,
  localDate: string,
  id = `local-${habitId}-${localDate}`,
): GameResponse {
  const rules = rulesFor(undefined);
  const day = game.days.find((d) => d.date === localDate);
  if (!day || day.checkins.some((c) => c.habitId === habitId)) return game;
  const isToday = localDate === game.today;
  const first = day.checkins.length === 0;
  const checkins = [...day.checkins, { id, habitId, localDate }];
  const done = new Set(checkins.map((c) => c.habitId));
  const fixed = day.plan.filter((p) => p.perWeek === undefined);
  const all = fixed.length > 0 && fixed.every((p) => done.has(p.id));
  const wasAll = fixed.length > 0 && fixed.every((p) => p.id !== habitId && done.has(p.id));
  const comeback = isToday && first && game.state.comebackPending;
  const xp =
    game.state.xp +
    rules.xpPerCheckin * (comeback ? rules.comebackMultiplier : 1) +
    (all && !wasAll ? rules.allDoneBonus : 0);
  const seasonOver = game.state.mapStage >= rules.stages;
  const streak = isToday && first ? game.state.streak + 1 : game.state.streak;
  return {
    ...game,
    state: {
      ...game.state,
      xp,
      level: levelProgress(xp, rules).level,
      streak,
      bestStreak: Math.max(game.state.bestStreak, streak),
      comebackPending: comeback ? false : game.state.comebackPending,
      ...(first ? { mapStage: seasonOver ? 1 : game.state.mapStage + 1 } : {}),
    },
    days: game.days.map((d) => (d.date === localDate ? { ...d, checkins } : d)),
    newBadges: [],
  };
}
