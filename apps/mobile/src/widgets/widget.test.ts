import type { GameResponse } from '@talewalk/shared';
import { emptyWidgetProps, widgetProps, type WidgetTexts, widgetTimeline } from './widget-data';

const t: WidgetTexts = {
  title: 'Today',
  empty: 'Open Talewalk',
  allDone: 'All done',
  nothingPlanned: 'Free day',
  streak: (n) => `${n} days`,
  summary: (a, b, n) => `${a} of ${b}, ${n}`,
};
const habit = (id: string) => ({ id, name: `Habit ${id}` }) as GameResponse['habits'][number];
const game = (plan: { id: string; perWeek?: number }[], done: string[]) =>
  ({
    today: '2026-11-30',
    state: { streak: 4 },
    habits: [habit('a'), habit('b')],
    days: [
      {
        date: '2026-11-30',
        plan,
        checkins: done.map((habitId) => ({ id: habitId, habitId, localDate: '2026-11-30' })),
      },
    ],
  }) as unknown as GameResponse;

const cases = [
  widgetProps(game([{ id: 'a' }, { id: 'b' }], ['a']), t),
  widgetProps(game([{ id: 'a' }], ['a']), t),
  widgetProps(game([], []), t),
  widgetProps(game([{ id: 'a', perWeek: 2 }], []), t),
  emptyWidgetProps(t),
];

test('shows progress and the next habit', () => {
  expect(cases[0]).toMatchObject({ done: '1/2', progress: 0.5, next: 'Habit b' });
  expect(cases[1]).toMatchObject({ next: 'All done' });
  expect(cases[2]).toMatchObject({ next: 'Free day' });
  expect(cases[2]).not.toHaveProperty('progress');
});

test('props never contain null or undefined (UserDefaults throws on NSNull)', () => {
  const { INITIAL_WIDGET_PROPS } = require('./today-widget');
  for (const p of [...cases, INITIAL_WIDGET_PROPS]) {
    expect(Object.values(p)).not.toContain(null);
    expect(Object.values(p)).not.toContain(undefined);
  }
});

test('is empty from midnight', () => {
  const [now, later] = widgetTimeline(game([{ id: 'a' }], []), t, new Date(2026, 10, 30, 12));
  expect(now?.props.ready).toBe(true);
  expect(later?.props.ready).toBe(false);
  expect(later?.date).toEqual(new Date(2026, 11, 1));
});

test('loading the module never throws, even when the native widget does', () => {
  jest.isolateModules(() => {
    const { createWidget } = require('expo-widgets') as { createWidget: jest.Mock };
    createWidget.mockImplementationOnce(() => {
      throw new Error('native');
    });
    expect((require('./today-widget') as { default: unknown }).default).toBeNull();
  });
});
