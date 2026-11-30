import { type Habit, texts } from '@talewalk/shared';
import { remindersFor } from './reminders';

const habit = (over: Partial<Habit>) =>
  ({ id: 'a', name: 'Read', reminderTime: '20:30', schedule: { type: 'daily' }, ...over }) as Habit;

test('daily, weekdays (iOS counts from Sunday) and Monday at 7', () => {
  const r = remindersFor(
    [
      habit({}),
      habit({ name: 'Tidy', schedule: { type: 'weekdays', days: [1, 7] } }),
      habit({ reminderTime: null }),
    ],
    texts.en,
  );
  expect(r.map((x) => [x.body, x.weekday, x.hour, x.minute])).toEqual([
    ['Read', undefined, 20, 30],
    ['Tidy', 2, 20, 30],
    ['Tidy', 1, 20, 30],
    [texts.en.notifications.chapterBody, 2, 7, 0],
  ]);
});
