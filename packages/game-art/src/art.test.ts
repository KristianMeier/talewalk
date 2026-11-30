import { expect, it } from 'vitest';
import {
  characterShapes,
  coastShapes,
  fogShapes,
  MAP,
  mapSvg,
  stagePoint,
  trailPath,
} from './index.js';

it('every stage is on the map and above the one before', () => {
  for (let s = 0; s <= MAP.stages; s++) {
    const p = stagePoint(s);
    expect(p.x).toBeGreaterThan(220);
    expect(p.x).toBeLessThan(880);
    if (s) expect(p.y).toBeLessThan(stagePoint(s - 1).y);
  }
  expect(stagePoint(99)).toEqual(stagePoint(66));
});
it('all paths are valid numbers', () => {
  const all = [
    ...coastShapes(),
    ...fogShapes(0),
    ...fogShapes(40),
    ...['fox', 'owl', 'bear', 'hare'].flatMap((t) =>
      (['idle', 'walk', 'cheer', 'rest'] as const).flatMap((p) => characterShapes(t, '#d98a3d', p)),
    ),
  ];
  for (const s of all) expect(s.d).toMatch(/^M[-\d.\sMLCQZaqt]+$/);
});
it('fog lifts when the season is complete, and the trail can be empty', () => {
  expect(fogShapes(66)).toEqual([]);
  expect(trailPath(3, 2)).toBe('M0 0');
});
it('draws an SVG', () =>
  expect(mapSvg({ stage: 3, y: 0, height: 900, label: 'x' })).toContain('</svg>'));
