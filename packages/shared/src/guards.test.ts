import { describe, expect, it } from 'vitest';
import {
  chapterProblem,
  extraAllowed,
  goalCategory,
  templateChapter,
  wordCount,
} from './guards.js';

const body = (n: number, extra = '') => `${'ord '.repeat(n - wordCount(extra))}${extra}`;
const chapter = (over = {}) => ({
  title: 'Over passet',
  body: body(150),
  cliffhanger: 'Og så …',
  ...over,
});

describe('chapterProblem', () => {
  it('accepts a good chapter', () => expect(chapterProblem(chapter())).toBeNull());
  it.each([
    [{ title: 'x'.repeat(61) }, 'title'],
    [{ title: ' ' }, 'title'],
    [{ body: body(119) }, 'length'],
    [{ body: body(201) }, 'length'],
    [{ cliffhanger: '' }, 'cliffhanger'],
    [{ body: body(150, 'du fik 30 XP') }, 'game_words'],
    [{ body: body(150, 'you reached level five') }, 'game_words'],
    [{ body: body(150, 'et nyt niveau') }, 'game_words'],
    [{ body: body(150, 'du burde skamme dig') }, 'shame'],
    [{ body: body(150, 'you failed again') }, 'shame'],
    [{ body: body(150, 'færre kalorier') }, 'health'],
    [{ body: body(150, 'see https://x.dk') }, 'markup'],
  ])('finds %o', (over, problem) => expect(chapterProblem(chapter(over))).toBe(problem));
  it('does not trip over harmless words', () =>
    expect(
      chapterProblem(chapter({ body: body(150, 'en skammel ved et pointeret tårn') })),
    ).toBeNull());
  it('lets the user’s own habit names contain anything', () =>
    expect(
      chapterProblem(chapter({ body: body(150, 'du gjorde Læs om XP') }), ['Læs om XP']),
    ).toBeNull());
});

describe('goalCategory', () => {
  it.each([
    'tabe 10 kg på en måned',
    'lose weight',
    'sove bedre',
    'træne mere',
    'go to the gym',
    'spise sundere',
    'stop smoking',
    'tage min medicin',
    'I want to run a marathon',
  ])('%s → health', (g) => expect(goalCategory(g)).toBe('health'));
  it.each([
    'jeg har det skidt',
    'I want to die',
    'stoppe med selvskade',
    'min spiseforstyrrelse',
    'my anxiety',
  ])('%s → serious', (g) => expect(goalCategory(g)).toBe('serious'));
  it.each([
    'Jeg vil læse mere',
    'holde orden på skrivebordet',
    'learn Spanish',
    'ringe til min mormor',
    'draw every day',
    'passe mine planter',
    'øve guitar',
    'skrive dagbog',
    'less time on my phone',
  ])('%s → ok', (g) => expect(goalCategory(g)).toBe('ok'));
});

describe('templateChapter', () => {
  const facts = {
    characterName: 'Rav',
    stages: 5,
    habits: [
      { name: 'Læs ti sider', days: 4 },
      { name: 'Ryd op', days: 1 },
    ],
    comeback: true,
    mapStage: 12,
    weekNumber: 2,
  };
  it.each(['da', 'en'] as const)(
    'tells the week in %s, for every variant and an empty week',
    (locale) => {
      for (const weekNumber of [1, 2, 3]) {
        const c = templateChapter({ ...facts, locale, weekNumber });
        expect(c.body).toContain('Læs ti sider');
        expect(c.body).toContain('5');
        expect(c.title.length).toBeLessThanOrEqual(60);
        const empty = templateChapter({ ...facts, locale, weekNumber, stages: 0, habits: [] });
        for (const x of [c, empty]) {
          expect(['length', null]).toContain(chapterProblem(x));
          expect(`${x.title}${x.body}${x.cliffhanger}`).not.toMatch(/undefined|null|NaN/);
        }
      }
    },
  );
});

describe('extraAllowed', () => {
  it('allows everyday deeds and refuses health and the body', () => {
    for (const ok of [
      'Tidied the garage',
      'Ryddede garagen',
      'Helped a neighbour',
      'Malede hegnet',
    ])
      expect([ok, extraAllowed(ok)]).toEqual([ok, true]);
    for (const no of [
      'Lost 2 kg',
      'Went for a run',
      'Løb 5 km',
      'Gym',
      'Sov otte timer',
      'Took my medicine',
    ])
      expect([no, extraAllowed(no)]).toEqual([no, false]);
  });
});
