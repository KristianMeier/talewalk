import type { HabitIdea, HabitInput } from '@talewalk/shared';

/** An idea picked in the ideas sheet, taken once by the screen below it. */
let picked: HabitIdea | null = null;
export const draft = {
  set(idea: HabitIdea) {
    picked = idea;
  },
  take(): HabitIdea | null {
    const v = picked;
    picked = null;
    return v;
  },
};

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
