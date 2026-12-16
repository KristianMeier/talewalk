import { generateKeyPairSync } from 'node:crypto';
import type { GameResponse } from '@talewalk/shared';
import { eq, sql } from 'drizzle-orm';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  createTestApp,
  day,
  guest,
  habit,
  type Mail,
  ORIGIN,
  PASSWORD,
  SECRET,
  signUp,
} from '../test/test-app.js';
import { type AppDb, rowsOf } from './db/client.js';
import * as t from './db/schema.js';
import { decrypt, encrypt } from './lib/crypto.js';
import { EXPORT_TABLES } from './services/account.js';
import { allow } from './services/rate-limit.js';
import { appleClientSecret, appleTokensFromEnv, socialFromEnv } from './services/social.js';

let app: Express;
let db: AppDb;
let mails: Mail[];
let close: () => Promise<void>;
const apple = {
  exchange: vi.fn(async () => 'refresh-token'),
  revoke: vi.fn(async () => undefined),
};

beforeAll(async () => {
  ({ app, db, close, mails } = await createTestApp({ deps: { apple: () => apple } }));
});
afterAll(() => close());

type Agent = ReturnType<typeof request.agent>;
const add = async (agent: Agent, over = {}) =>
  (await agent.post('/api/habits').send(habit(over)).expect(201)).body.id as string;
const check = (agent: Agent, habitId: string, localDate = day(), checkedAt = new Date()) =>
  agent.post('/api/checkins').send({ habitId, localDate, checkedAt: checkedAt.toISOString() });
const extra = (agent: Agent, label: string, localDate = day(), id?: string) =>
  agent
    .post('/api/extras')
    .send({ label, localDate, checkedAt: new Date().toISOString(), ...(id ? { id } : {}) });
const game = async (agent: Agent) =>
  (await agent.get('/api/game').expect(200)).body as GameResponse;
const post = (path: string, body: object) =>
  request(app).post(`/api/auth${path}`).set('Origin', ORIGIN).send(body);

describe('health and errors', () => {
  it('answers health, 404 and bad JSON', async () => {
    expect((await request(app).get('/api/health')).body.ok).toBe(true);
    await request(app).get('/api/nope').expect(404);
    await request(app)
      .post('/api/guest')
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400);
  });
  it('closes everything without a session', async () => {
    for (const path of ['/api/game', '/api/profile', '/api/habits', '/api/me/export']) {
      await request(app).get(path).expect(401);
    }
  });
});

describe('guest', () => {
  it('needs the 16+ confirmation and can use everything', async () => {
    await request(app).post('/api/guest').send({}).expect(400);
    const { agent, res } = await guest(app);
    expect(res.status).toBe(201);
    const id = await add(agent);
    expect((await check(agent, id).expect(200)).body.state.xp).toBe(25);
    const profile = await agent.get('/api/profile').expect(200);
    expect(profile.body.user).toEqual({ email: null, isGuest: true, ageConfirmed: true });
  });
  it('is limited per IP', async () => {
    const limited = await createTestApp({ deps: { guestsPerIpPerHour: 1 } });
    await request(limited.app).post('/api/guest').send({ ageConfirmed: true }).expect(201);
    await request(limited.app).post('/api/guest').send({ ageConfirmed: true }).expect(429);
    await limited.close();
  });
  it('moves everything to a new account, then the guest is gone', async () => {
    const g = await guest(app);
    const id = await add(g.agent);
    await g.agent.put('/api/profile').send({ characterName: 'Mossy' }).expect(200);
    await check(g.agent, id).expect(200);
    await extra(g.agent, 'Tidied the garage').expect(200);
    const { agent } = await signUp(app);
    await agent.post('/api/guest/upgrade').send({ guestCookie: g.cookie }).expect(200);
    expect((await game(agent)).state.xp).toBe(30);
    expect((await agent.get('/api/profile')).body.profile.characterName).toBe('Mossy');
    await g.agent.get('/api/game').expect(401);
  });
  it.each(['guest', 'account'] as const)(
    'asks which journey to keep, and keeps the %s one',
    async (keep) => {
      const g = await guest(app);
      await add(g.agent, { name: 'Guest habit' });
      const { agent } = await signUp(app);
      await add(agent, { name: 'Account habit' });
      const up = (body: object) =>
        agent.post('/api/guest/upgrade').send({ guestCookie: g.cookie, ...body });
      expect((await up({}).expect(409)).body.error.code).toBe('CHOOSE_JOURNEY');
      expect((await game(agent)).habits.map((h) => h.name)).toEqual(['Account habit']);
      await up({ keep }).expect(200);
      expect((await game(agent)).habits.map((h) => h.name)).toEqual([
        keep === 'guest' ? 'Guest habit' : 'Account habit',
      ]);
    },
  );
  it('cannot take over another real account through the upgrade', async () => {
    const victim = await signUp(app);
    const cookie = ((victim.res.headers['set-cookie'] ?? []) as unknown as string[])
      .map((c) => c.split(';')[0])
      .join('; ');
    const { agent } = await signUp(app);
    await agent.post('/api/guest/upgrade').send({ guestCookie: cookie }).expect(400);
    await agent.post('/api/guest/upgrade').send({ guestCookie: 'x=y' }).expect(400);
    await victim.agent.get('/api/profile').expect(200);
  });
  it('is deleted after 180 days, by cron with the secret only', async () => {
    const g = await guest(app);
    const { agent } = await signUp(app);
    await db
      .update(t.users)
      .set({ lastSeenAt: new Date(Date.now() - 181 * 86_400_000) })
      .where(sql`true`);
    await agent.get('/api/profile').expect(200);
    await request(app).get('/api/cron/purge').expect(401);
    await request(app).get('/api/cron/purge').set('Authorization', 'Bearer wrong').expect(401);
    const res = await request(app)
      .get('/api/cron/purge')
      .set('Authorization', 'Bearer cron')
      .expect(200);
    expect(res.body.deletedGuests).toBeGreaterThan(0);
    await g.agent.get('/api/game').expect(401);
    await agent.get('/api/game').expect(200);
  });
});

describe('demo / demo', () => {
  const demo = (over = {}) =>
    request(app)
      .post('/api/demo')
      .send({ username: 'demo', password: 'demo', ageConfirmed: true, locale: 'da', ...over });
  it('gives everyone a journey of their own', async () => {
    const start = async () => {
      const res = await demo().expect(201);
      const cookie = ((res.headers['set-cookie'] ?? []) as unknown as string[])
        .map((c) => c.split(';')[0])
        .join('; ');
      const get = (path: string) => request(app).get(path).set('Cookie', cookie).expect(200);
      return { get, cookie };
    };
    const [a, b] = [await start(), await start()];
    const game = (await a.get('/api/game')).body as GameResponse;
    // Three whole weeks, one missed day, plus the days of this week.
    expect(game.state.mapStage).toBeGreaterThanOrEqual(20);
    expect(game.habits[0]?.name).toBe('Læs ti sider');
    expect((await a.get('/api/profile')).body.user).toMatchObject({ isGuest: true, email: null });
    expect((await a.get('/api/chapters')).body.chapters).toHaveLength(3);
    await request(app).delete('/api/me').set('Cookie', a.cookie).expect(204);
    await b.get('/api/game');
  });
  it('needs the right words and 16+, and is limited like guests', async () => {
    await demo({ password: 'x' }).expect(400);
    await demo({ ageConfirmed: false }).expect(400);
    const limited = await createTestApp({ deps: { guestsPerIpPerHour: 1 } });
    const go = () =>
      request(limited.app)
        .post('/api/demo')
        .send({ username: 'demo', password: 'demo', ageConfirmed: true, locale: 'en' });
    await go().expect(201);
    await go().expect(429);
    await limited.close();
  });
  it('is not a Better Auth account', async () => {
    expect(
      (await post('/sign-in/email', { email: 'demo', password: 'demo' })).status,
    ).toBeGreaterThanOrEqual(400);
  });
});

describe('email login', () => {
  it('needs 16+, signs in and out', async () => {
    expect((await signUp(app, { ageConfirmed: false })).res.status).toBe(400);
    const { agent, email } = await signUp(app);
    await agent.get('/api/game').expect(200);
    await agent.post('/api/auth/sign-out').set('Origin', ORIGIN).send({}).expect(200);
    await agent.get('/api/game').expect(401);
    await post('/sign-in/email', { email, password: PASSWORD }).expect(200);
    await post('/sign-in/email', { email, password: 'wrong-password' }).expect(401);
  });
  it('closes every other auth route, also the OTP plugin’s', async () => {
    for (const path of [
      '/sign-in/email-otp',
      '/email-otp/send-verification-otp',
      '/email-otp/verify-email',
      '/email-otp/check-verification-otp',
      '/email-otp/request-email-change',
      '/email-otp/change-email',
      '/forget-password/email-otp',
      '/update-user',
      '/change-email',
      '/link-social',
      '/delete-user',
      '/request-password-reset',
    ]) {
      expect(
        (await post(path, { email: 'a@example.com', otp: '123456', type: 'sign-in' })).status,
        path,
      ).toBe(404);
    }
    await post('/sign-in/social', { provider: 'google', callbackURL: '/' }).expect(400);
  });
  it('resets the password with a code and closes all sessions', async () => {
    const { agent, email } = await signUp(app);
    mails.length = 0;
    await post('/email-otp/request-password-reset', { email }).expect(200);
    const otp = /\d{6}/.exec(mails[0]?.text ?? '')?.[0] ?? '';
    expect(mails[0]?.to).toBe(email);
    const stored = JSON.stringify(await db.select().from(t.verifications));
    expect(stored).not.toContain(`"${otp}`);
    await post('/email-otp/reset-password', {
      email,
      otp: '000000',
      password: 'brand-new-pass',
    }).expect(400);
    await post('/email-otp/reset-password', { email, otp, password: 'brand-new-pass' }).expect(200);
    await agent.get('/api/game').expect(401);
    await post('/sign-in/email', { email, password: PASSWORD }).expect(401);
    await post('/sign-in/email', { email, password: 'brand-new-pass' }).expect(200);
    await post('/email-otp/reset-password', { email, otp, password: 'another-pass-1' }).expect(400);
  });
  it('gives the code three attempts only', async () => {
    const { email } = await signUp(app);
    mails.length = 0;
    await post('/email-otp/request-password-reset', { email });
    const otp = /\d{6}/.exec(mails[0]?.text ?? '')?.[0] ?? '';
    const wrong = otp === '111111' ? '222222' : '111111';
    for (let i = 0; i < 3; i++)
      await post('/email-otp/reset-password', { email, otp: wrong, password: 'brand-new-pass' });
    expect(
      (await post('/email-otp/reset-password', { email, otp, password: 'brand-new-pass' })).status,
    ).not.toBe(200);
  });
  it('answers the same whether the email exists or not, and only mails email accounts', async () => {
    mails.length = 0;
    const a = await post('/email-otp/request-password-reset', { email: 'nobody@example.com' });
    const { email, res } = await signUp(app);
    const b = await post('/email-otp/request-password-reset', { email });
    expect([a.status, a.body]).toEqual([b.status, b.body]);
    await db
      .update(t.accounts)
      .set({ providerId: 'google' })
      .where(eq(t.accounts.userId, res.body.user.id));
    mails.length = 0;
    await post('/email-otp/request-password-reset', { email }).expect(200);
    expect(mails).toEqual([]);
    await post('/email-otp/reset-password', {
      email,
      otp: '123456',
      password: 'brand-new-pass',
    }).expect(400);
  });
  it('is rate limited per email in the database, without storing the address', async () => {
    const limited = await createTestApp({ auth: { limits: true } });
    const ask = () =>
      request(limited.app)
        .post('/api/auth/email-otp/request-password-reset')
        .set('Origin', ORIGIN)
        .send({ email: 'x@example.com' });
    for (let i = 0; i < 3; i++) await ask().expect(200);
    await ask().expect(429);
    expect(JSON.stringify(await limited.db.select().from(t.rateLimits))).not.toContain(
      'x@example.com',
    );
    await limited.close();
  });
  it('a rate limit window starts over', async () => {
    const hit = () => allow(db, SECRET, 'w', 'me', 60, 1);
    expect([await hit(), await hit()]).toEqual([true, false]);
    await db.update(t.rateLimits).set({ windowStart: new Date(Date.now() - 61_000) });
    expect(await hit()).toBe(true);
  });
  it('never stores IP or user agent on sessions', async () => {
    await signUp(app);
    const rows = await db.select().from(t.sessions);
    expect(rows.every((s) => s.ipAddress === null && s.userAgent === null)).toBe(true);
  });
});

describe('Apple and Google', () => {
  it('are off without keys', () => {
    expect(socialFromEnv({})).toEqual({});
    expect(appleTokensFromEnv({})).toBeNull();
    expect(
      Object.keys(socialFromEnv({ GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' })),
    ).toEqual(['google']);
  });
  it('users without 16+ confirmation get 403 everywhere but export and delete', async () => {
    const { agent, res } = await signUp(app);
    await db.update(t.users).set({ ageConfirmedAt: null }).where(eq(t.users.id, res.body.user.id));
    for (const path of ['/api/game', '/api/habits']) {
      expect((await agent.get(path).expect(403)).body.error.code).toBe('AGE_REQUIRED');
    }
    await agent.get('/api/me/export').expect(200);
    await agent.post('/api/me/age').send({ ageConfirmed: true }).expect(200);
    await agent.get('/api/game').expect(200);
  });
  it('stores the Apple token encrypted and revokes it on deletion, even if Apple fails', async () => {
    const { agent, res } = await signUp(app);
    await agent.post('/api/me/apple-code').send({ code: 'c' }).expect(200);
    const [row] = await db
      .select()
      .from(t.appleTokens)
      .where(eq(t.appleTokens.userId, res.body.user.id));
    expect(row?.tokenEncrypted).not.toContain('refresh-token');
    expect(decrypt(row?.tokenEncrypted ?? '', SECRET)).toBe('refresh-token');
    apple.revoke.mockRejectedValueOnce(new Error('down'));
    await agent.delete('/api/me').expect(204);
    expect(apple.revoke).toHaveBeenCalledWith('refresh-token');
    await agent.get('/api/game').expect(401);
  });
  it('signs Apple’s client secret and calls its endpoints', async () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const jwt = appleClientSecret({ teamId: 'T', keyId: 'K', privateKey: pem });
    expect(JSON.parse(Buffer.from(jwt.split('.')[1] ?? '', 'base64url').toString())).toMatchObject({
      iss: 'T',
      sub: 'app.talewalk',
    });
    const doFetch = vi.fn(async () => Response.json({ refresh_token: 'r' }));
    const tokens = appleTokensFromEnv(
      { APPLE_TEAM_ID: 'T', APPLE_KEY_ID: 'K', APPLE_PRIVATE_KEY: pem.replace(/\n/g, '\\n') },
      doFetch as unknown as typeof fetch,
    );
    expect(await tokens?.exchange('code')).toBe('r');
    await tokens?.revoke('r');
    expect(doFetch.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      'https://appleid.apple.com/auth/token',
      'https://appleid.apple.com/auth/revoke',
    ]);
  });
  it('encryption refuses a changed text', () => {
    const parts = encrypt('secret text', SECRET).split('.');
    const bytes = Buffer.from(parts[2] ?? '', 'base64url');
    bytes[0] = (bytes[0] ?? 0) ^ 1;
    const changed = [parts[0], parts[1], bytes.toString('base64url')].join('.');
    expect(() => decrypt(changed, SECRET)).toThrow();
  });
});

describe('profile', () => {
  it('keeps two separate consents that can be withdrawn', async () => {
    const { agent } = await signUp(app);
    expect((await agent.get('/api/profile')).body.profile).toBeNull();
    const put = async (b: object) =>
      (await agent.put('/api/profile').send(b).expect(200)).body.profile;
    expect(await put({ characterType: 'owl', locale: 'da' })).toMatchObject({
      characterType: 'owl',
      locale: 'da',
      aiConsent: false,
      voiceConsent: false,
    });
    expect(await put({ aiConsent: true })).toMatchObject({
      aiConsent: true,
      voiceConsent: false,
      characterType: 'owl',
    });
    expect(await put({ voiceConsent: true, aiConsent: false })).toMatchObject({
      aiConsent: false,
      voiceConsent: true,
    });
    await agent.put('/api/profile').send({ timezone: 'Mars/Base' }).expect(400);
  });
});

describe('logs', () => {
  it('never hold an email, also when the database fails', async () => {
    const broken = await createTestApp();
    await broken.close();
    const out: string[] = [];
    const spies = (['error', 'warn', 'log', 'info'] as const).map((m) =>
      vi
        .spyOn(console, m)
        .mockImplementation(
          (...a: unknown[]) =>
            void out.push(
              a
                .map((x) =>
                  x instanceof Error
                    ? `${x.stack} ${JSON.stringify(x)}`
                    : typeof x === 'object'
                      ? JSON.stringify(x)
                      : String(x),
                )
                .join(' '),
            ),
        ),
    );
    for (const path of ['/sign-in/email', '/sign-up/email', '/email-otp/request-password-reset']) {
      const res = await request(broken.app).post(`/api/auth${path}`).set('Origin', ORIGIN).send({
        email: 'private.person@example.com',
        name: 'Private',
        password: PASSWORD,
        ageConfirmed: true,
      });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(res.body)).not.toContain('private.person');
    }
    spies.forEach((s) => s.mockRestore());
    expect(out.join('\n')).not.toContain('private.person');
  });
});

describe('habits', () => {
  it('a repeated request with the same id creates one habit, and never reveals another user’s', async () => {
    const { agent } = await signUp(app);
    const other = await signUp(app);
    const id = '6f9619ff-8b86-4d01-b42d-00cf4fc964ff';
    for (let i = 0; i < 2; i++)
      expect(
        (
          await agent
            .post('/api/habits')
            .send({ ...habit(), id })
            .expect(201)
        ).body.id,
      ).toBe(id);
    expect((await agent.get('/api/habits')).body.habits).toHaveLength(1);
    await other.agent
      .post('/api/habits')
      .send({ ...habit(), id })
      .expect(409);
  });
  it('yesterday can be checked off after a long break', async () => {
    const { agent, res } = await signUp(app);
    const id = await add(agent);
    await db
      .update(t.dayPlans)
      .set({ localDate: day(-90) })
      .where(eq(t.dayPlans.userId, res.body.user.id));
    await check(agent, id, day(-1)).expect(200);
  });
  it('allows five active', async () => {
    const { agent } = await signUp(app);
    const ids = [];
    for (let i = 0; i < 5; i++) ids.push(await add(agent));
    expect((await agent.post('/api/habits').send(habit()).expect(409)).body.error.code).toBe(
      'HABIT_LIMIT',
    );
    await agent.delete(`/api/habits/${ids[0]}`).expect(204);
    await add(agent);
  });
  it('validates input and only touches the user’s own', async () => {
    const { agent } = await signUp(app);
    const other = await signUp(app);
    const id = await add(agent);
    await agent
      .post('/api/habits')
      .send(habit({ name: '  ' }))
      .expect(400);
    await agent
      .post('/api/habits')
      .send(habit({ name: 'x'.repeat(41) }))
      .expect(400);
    await agent
      .post('/api/habits')
      .send(habit({ schedule: { type: 'weekdays', days: [] } }))
      .expect(400);
    await other.agent.patch(`/api/habits/${id}`).send({ name: 'Mine' }).expect(404);
    await other.agent.delete(`/api/habits/${id}`).expect(404);
    await check(other.agent, id).expect(422);
    expect(
      (await agent.patch(`/api/habits/${id}`).send({ name: 'New' }).expect(200)).body.name,
    ).toBe('New');
    await agent.patch('/api/habits/not-an-id').send({ name: 'x' }).expect(404);
  });
  it('deleting empties the texts but keeps the points', async () => {
    const { agent } = await signUp(app);
    const id = await add(agent, { name: 'Secret' });
    await check(agent, id).expect(200);
    await agent.delete(`/api/habits/${id}`).expect(204);
    const [row] = await db.select().from(t.habits).where(eq(t.habits.id, id));
    expect([row?.name, row?.cue, row?.size]).toEqual(['', '', '']);
    const g = await game(agent);
    expect([g.habits.length, g.state.xp]).toEqual([0, 25]);
  });
  it('a schedule change does not rewrite the past', async () => {
    const { agent, res } = await signUp(app);
    const id = await add(agent);
    await db
      .update(t.dayPlans)
      .set({ localDate: day(-3) })
      .where(eq(t.dayPlans.userId, res.body.user.id));
    await agent
      .patch(`/api/habits/${id}`)
      .send({ schedule: { type: 'perWeek', times: 2 } })
      .expect(200);
    const plans = await db
      .select()
      .from(t.dayPlans)
      .where(eq(t.dayPlans.userId, res.body.user.id))
      .orderBy(t.dayPlans.localDate);
    expect(plans.map((p) => p.habitIds[0]?.perWeek ?? 'fixed')).toEqual([
      'fixed',
      'fixed',
      'fixed',
      2,
    ]);
  });
});

describe('check-ins', () => {
  it('is idempotent, also for parallel calls', async () => {
    const { agent } = await signUp(app);
    const id = await add(agent);
    await Promise.all([check(agent, id), check(agent, id), check(agent, id)]);
    const g = await game(agent);
    expect([g.state.xp, g.state.mapStage, g.days[1]?.checkins.length]).toEqual([25, 1, 1]);
  });
  it('reports new badges once and takes XP back on undo', async () => {
    const { agent } = await signUp(app);
    const id = await add(agent);
    const first = (await check(agent, id)).body as GameResponse;
    expect(first.newBadges).toContain('first_step');
    expect((await game(agent)).newBadges).toEqual([]);
    const undone = await agent
      .delete(`/api/checkins/${first.days[1]?.checkins[0]?.id}`)
      .expect(200);
    expect(undone.body.state).toMatchObject({ xp: 0, mapStage: 0, streak: 0 });
    expect(undone.body.badges).toEqual([]);
    expect((await check(agent, id).expect(200)).body.state.xp).toBe(25);
  });
  it('accepts yesterday and a queue, refuses older and unplanned days', async () => {
    const { agent, res } = await signUp(app);
    const id = await add(agent);
    await db
      .update(t.dayPlans)
      .set({ localDate: day(-5) })
      .where(eq(t.dayPlans.userId, res.body.user.id));
    const ago = (d: number) => new Date(Date.now() - d * 86_400_000);
    await check(agent, id, day(-1)).expect(200);
    await check(agent, id, day(-2)).expect(422);
    await check(agent, id, day(-3), ago(3)).expect(200);
    await check(agent, id, day(-6), ago(6)).expect(422);
    await check(agent, id, day(-8), ago(8)).expect(422);
    await check(agent, id, day(1), ago(-1)).expect(422);
  });
  it('cannot undo someone else’s or an old one', async () => {
    const { agent, res } = await signUp(app);
    const other = await signUp(app);
    const id = await add(agent);
    const c = ((await check(agent, id)).body as GameResponse).days[1]?.checkins[0]?.id;
    await other.agent.delete(`/api/checkins/${c}`).expect(404);
    await db
      .update(t.checkins)
      .set({ localDate: day(-2) })
      .where(eq(t.checkins.userId, res.body.user.id));
    await agent.delete(`/api/checkins/${c}`).expect(404);
  });
});

describe('extra activities', () => {
  it('give 5 XP each, at most 3 a day, also for parallel calls, and only XP', async () => {
    const { agent } = await signUp(app);
    await add(agent);
    await Promise.all(['A', 'B', 'C', 'D'].map((l) => extra(agent, `Tidied ${l}`)));
    const g = await game(agent);
    expect(g.days[1]?.extras?.map((x) => x.label).sort()).toEqual(
      expect.arrayContaining([expect.stringMatching(/^Tidied/)]),
    );
    expect([g.state.xp, g.state.mapStage, g.state.streak, g.days[1]?.extras?.length]).toEqual([
      15, 0, 0, 3,
    ]);
    expect((await extra(agent, 'Painted').expect(409)).body.error.code).toBe('EXTRA_LIMIT');
    expect((await extra(agent, 'Painted', day(-1)).expect(200)).body.state.xp).toBe(20);
  });
  it('is idempotent with an id, and can be undone today and yesterday only', async () => {
    const { agent, res } = await signUp(app);
    const id = '7d3f2a4e-5b6c-4d7e-8f90-a1b2c3d4e5f6';
    await extra(agent, 'Helped a neighbour', day(), id).expect(200);
    await extra(agent, 'Helped a neighbour', day(), id).expect(200);
    expect((await game(agent)).days[1]?.extras).toEqual([
      { id, label: 'Helped a neighbour', localDate: day() },
    ]);
    const other = await signUp(app);
    await other.agent.delete(`/api/extras/${id}`).expect(404);
    expect((await agent.delete(`/api/extras/${id}`).expect(200)).body.state.xp).toBe(0);
    const x = ((await extra(agent, 'Baked bread')).body as GameResponse).days[1]?.extras?.[0]?.id;
    await db
      .update(t.extras)
      .set({ localDate: day(-2) })
      .where(eq(t.extras.userId, res.body.user.id));
    await agent.delete(`/api/extras/${x}`).expect(404);
  });
  it('refuses wrong days, empty or long labels, and anything about health', async () => {
    const { agent } = await signUp(app);
    await extra(agent, 'Old', day(-2)).expect(422);
    await extra(agent, '  ').expect(400);
    await extra(agent, 'x'.repeat(41)).expect(400);
    expect((await extra(agent, 'Lost weight').expect(422)).body.error.code).toBe(
      'EXTRA_NOT_ALLOWED',
    );
  });
});

describe('privacy', () => {
  it('every table with user_id cascades and is in the export', async () => {
    const tables = rowsOf<{ table_name: string }>(
      await db.execute(
        sql`select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`,
      ),
    ).map((r) => r.table_name);
    const special = ['accounts', 'sessions', 'apple_tokens'];
    expect(tables.sort()).toEqual([...Object.keys(EXPORT_TABLES), ...special].sort());
    const cascades = rowsOf<{ table_name: string }>(
      await db.execute(sql`select tc.table_name from information_schema.table_constraints tc
        join information_schema.referential_constraints rc on rc.constraint_name = tc.constraint_name
        join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name
        where k.column_name = 'user_id' and rc.delete_rule = 'CASCADE'`),
    ).map((r) => r.table_name);
    expect([...new Set(cascades)].sort()).toEqual(tables);
  });
  it('exports everything but secrets, and deletes everything', async () => {
    const { agent, res } = await signUp(app);
    const userId = res.body.user.id as string;
    const id = await add(agent, { name: 'Exported habit' });
    await check(agent, id);
    const body = (await agent.get('/api/me/export').expect(200)).body;
    for (const name of [...Object.keys(EXPORT_TABLES), 'accounts', 'sessions', 'apple_tokens']) {
      expect(Array.isArray(body[name]), name).toBe(true);
    }
    const text = JSON.stringify(body);
    expect(text).toContain('Exported habit');
    expect(text).not.toMatch(/password|"token/i);
    await agent.delete('/api/me').expect(204);
    for (const table of [...Object.values(EXPORT_TABLES), t.accounts, t.sessions]) {
      expect(await db.select().from(table).where(eq(table.userId, userId))).toEqual([]);
    }
  });
  it('a guest can delete everything too', async () => {
    const { agent } = await guest(app);
    await add(agent);
    await agent.delete('/api/me').expect(204);
    await agent.get('/api/game').expect(401);
  });
});
