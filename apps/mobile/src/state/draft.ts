import type { HabitInput } from '@talewalk/shared';

export const emptyHabit = (): HabitInput => ({
  name: '',
  cue: '',
  size: '',
  schedule: { type: 'daily' },
  reminderTime: null,
  icon: 'star.fill',
  color: 'teal',
  excludeFromAi: false,
});
