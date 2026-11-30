import { expect, it } from 'vitest';
import { goalCategory } from '../guards.js';
import { HABIT_ICONS } from '../schemas.js';
import { texts } from './index.js';

const shape = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(shape)
    : typeof v === 'object' && v
      ? Object.fromEntries(
          Object.entries(v)
            .sort()
            .map(([k, x]) => [k, shape(x)]),
        )
      : typeof v === 'function'
        ? `fn${v.length}`
        : typeof v;

it('Danish and English have the same keys', () => {
  expect(shape(texts.da)).toEqual(shape(texts.en));
});
it('has no empty text', () => {
  expect(JSON.stringify(texts)).not.toMatch(/:""|\[""|,""/);
});
it.each(['da', 'en'] as const)('30 templates without health, food, sleep or exercise (%s)', (l) => {
  const items = texts[l].templates.flatMap((c) => c.items);
  expect([texts[l].templates.length, items.length]).toEqual([6, 30]);
  for (const [name, cue, icon] of items) {
    expect(name.length).toBeLessThanOrEqual(40);
    expect(HABIT_ICONS).toContain(icon);
    // "Eat together without phones" is about company, not food.
    if (!/telefon|phone/i.test(name)) expect([name, goalCategory(name)]).toEqual([name, 'ok']);
    expect(cue.length).toBeLessThanOrEqual(140);
  }
  expect(texts[l].habit.icons.length).toBe(HABIT_ICONS.length);
});
