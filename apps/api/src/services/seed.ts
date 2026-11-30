import {
  addDays,
  dateRange,
  localDateOf,
  mondayOf,
  templateChapter,
  weekNumber,
} from '@talewalk/shared';
import { and, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client.js';
import * as t from '../db/schema.js';
import { refreshGame } from './game.js';

const TZ = 'Europe/Copenhagen';

/** Three weeks of data for an existing, empty email account (App Review, simulator). */
export async function seedReview(db: AppDb, email: string, da = false): Promise<string> {
  const [user] = await db
    .select()
    .from(t.users)
    .where(and(eq(t.users.email, email), eq(t.users.isGuest, false)));
  if (!user) throw new Error('No such account. Create it in the app first.');
  return seedUser(db, user.id, da);
}

/** Refuses a user that already has habits. */
export async function seedUser(db: AppDb, userId: string, da = false): Promise<string> {
  const user = { id: userId };
  if ((await db.select().from(t.habits).where(eq(t.habits.userId, user.id))).length) {
    throw new Error('The account already has habits. Nothing was changed.');
  }
  const today = localDateOf(new Date(), TZ);
  const start = addDays(mondayOf(today), -21);
  await db
    .insert(t.profiles)
    .values({
      userId: user.id,
      characterType: 'owl',
      characterName: 'Mossy',
      characterColor: 'teal',
      timezone: TZ,
    })
    .onConflictDoNothing();
  const habits = await db
    .insert(t.habits)
    .values(
      // Neutral on purpose (no health, no real people's names): App Review and friends see them.
      [
        [
          da ? 'Læs ti sider' : 'Read ten pages',
          da
            ? 'Når jeg har lavet aftente, så læser jeg'
            : 'When I have made evening tea, I will read',
          'book.fill',
          'indigo',
        ],
        [
          da ? 'Vand planterne' : 'Water the plants',
          da
            ? 'Når jeg har drukket morgenkaffe, så vander jeg planterne'
            : 'When I have had morning coffee, I will water the plants',
          'leaf.fill',
          'moss',
        ],
        [
          da ? 'Skriv tre linjer' : 'Write three lines',
          da
            ? 'Når jeg har ryddet bordet, så skriver jeg tre linjer'
            : 'When I have cleared the table, I will write three lines',
          'pencil',
          'coral',
        ],
      ].map(([name, cue, icon, color], i) => ({
        userId: user.id,
        name: name ?? '',
        cue: cue ?? '',
        size: da ? '2 minutter' : '2 minutes',
        schedule: { type: 'daily' as const },
        icon: icon ?? '',
        color: color ?? '',
        sortOrder: i + 1,
      })),
    )
    .returning();
  const days = dateRange(start, addDays(today, -1));
  await db
    .insert(t.dayPlans)
    .values(
      [...days, today].map((localDate) => ({
        userId: user.id,
        localDate,
        habitIds: habits.map((h) => ({ id: h.id })),
      })),
    )
    .onConflictDoNothing();
  // Nearly every day, with one missed day and a comeback.
  const missed = addDays(start, 4);
  await db.insert(t.checkins).values(
    days
      .filter((d) => d !== missed)
      .flatMap((localDate, i) =>
        habits
          .filter((_, h) => (i + h) % 4 !== 3)
          .map((h, n) => ({
            userId: user.id,
            habitId: h.id,
            localDate,
            checkedAt: new Date(`${localDate}T${String(7 + n * 5).padStart(2, '0')}:00:00Z`),
          })),
      ),
  );
  const { state, history } = await refreshGame(db, user.id, TZ, today);
  for (let w = 0; w < 3; w++) {
    const monday = addDays(start, w * 7);
    const week = new Set(dateRange(monday, addDays(monday, 6)));
    const number = weekNumber(state.seasonStartedOn ?? start, monday);
    const chapter = templateChapter({
      locale: da ? 'da' : 'en',
      characterName: 'Mossy',
      stages: state.stageDates.filter((d) => week.has(d)).length,
      habits: habits.map((h) => ({
        name: h.name,
        days: history.checkins.filter((c) => c.habitId === h.id && week.has(c.date)).length,
      })),
      comeback: state.comebackDates.some((d) => week.has(d)),
      mapStage: state.mapStage,
      weekNumber: number,
    });
    await db
      .insert(t.chapters)
      .values({
        userId: user.id,
        seasonNumber: 1,
        weekNumber: number,
        ...chapter,
        source: 'template',
      })
      .onConflictDoNothing();
  }
  return `Seeded: stage ${state.mapStage}, level ${state.level}, 3 chapters.`;
}
