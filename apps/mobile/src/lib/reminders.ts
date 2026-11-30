import type { Habit, Texts } from '@talewalk/shared';
import * as Notifications from 'expo-notifications';

export type Reminder = {
  title: string;
  body: string;
  hour: number;
  minute: number;
  weekday?: number;
};

/** iOS counts weekdays from Sunday = 1; ours are Monday = 1 … Sunday = 7. */
const iosWeekday = (day: number) => (day % 7) + 1;

export function remindersFor(habits: Habit[], t: Texts): Reminder[] {
  const out: Reminder[] = habits.flatMap((h): Reminder[] => {
    if (!h.reminderTime) return [];
    const [hour = 0, minute = 0] = h.reminderTime.split(':').map(Number);
    const base = { title: t.notifications.habitTitle, body: h.name, hour, minute };
    return h.schedule.type === 'weekdays'
      ? h.schedule.days.map((d) => ({ ...base, weekday: iosWeekday(d) }))
      : [base];
  });
  return [
    ...out,
    {
      title: t.notifications.chapterTitle,
      body: t.notifications.chapterBody,
      hour: 7,
      minute: 0,
      weekday: 2,
    },
  ];
}

export async function askPermission(): Promise<boolean> {
  try {
    const now = await Notifications.getPermissionsAsync();
    if (now.granted) return true;
    if (!now.canAskAgain) return false;
    return (
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: false, allowSound: true },
      })
    ).granted;
  } catch {
    return false;
  }
}

let running: Promise<void> = Promise.resolve();

/** Replaces all local notifications. Only local ones: there is no push server. */
export function syncReminders(enabled: boolean, habits: Habit[], t: Texts): Promise<void> {
  running = running.then(async () => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;
      for (const r of remindersFor(habits, t)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: r.title, body: r.body },
          trigger:
            r.weekday === undefined
              ? {
                  type: Notifications.SchedulableTriggerInputTypes.DAILY,
                  hour: r.hour,
                  minute: r.minute,
                }
              : {
                  type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                  weekday: r.weekday,
                  hour: r.hour,
                  minute: r.minute,
                },
        });
      }
    } catch {
      // Reminders are an extra; the app works without them.
    }
  });
  return running;
}
