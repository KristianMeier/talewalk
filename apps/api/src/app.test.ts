import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from './app.js';

it('answers the health check', async () => {
  const res = await request(createApp()).get('/api/health');
  expect(res.body).toMatchObject({ ok: true });
});
