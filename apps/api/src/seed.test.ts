import { goalCategory } from '@talewalk/shared';
import { expect, it } from 'vitest';
import { createTestApp, signUp } from '../test/test-app.js';
import { seedReview } from './services/seed.js';

it('fills an empty account once, and never an account with data', async () => {
  const { app, db, close } = await createTestApp();
  const { agent, email } = await signUp(app);
  expect(await seedReview(db, email)).toContain('3 chapters');
  await expect(seedReview(db, email)).rejects.toThrow('already has habits');
  await expect(seedReview(db, 'nobody@example.com')).rejects.toThrow('No such account');
  const { body } = await agent.get('/api/game').expect(200);
  // 20 on a Monday, one more for each day of the week after it.
  expect(body.state.mapStage).toBeGreaterThanOrEqual(20);
  expect(body.state.mapStage).toBeLessThanOrEqual(26);
  expect((await agent.post('/api/chapters/current').send({})).body.chapters).toHaveLength(3);
  await close();
});

it.each([true, false])('the demo has no health habits (Danish: %s)', async (da) => {
  const { app, db, close } = await createTestApp();
  const { agent, email } = await signUp(app);
  await seedReview(db, email, da);
  const { habits } = (await agent.get('/api/habits')).body as { habits: { name: string }[] };
  expect(habits.map((h) => goalCategory(h.name))).toEqual(['ok', 'ok', 'ok']);
  await close();
});
