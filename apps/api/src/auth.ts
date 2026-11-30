import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { expo } from '@better-auth/expo';
import { MIN_PASSWORD_LENGTH } from '@talewalk/shared';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { and, eq } from 'drizzle-orm';
import type { AppDb } from './db/client.js';
import * as schema from './db/schema.js';
import { clientIp } from './lib/http.js';
import { type Mailer, resetMail } from './services/mail.js';
import { allow } from './services/rate-limit.js';
import { fallbackName, type SocialProviders } from './services/social.js';

/** Everything else Better Auth and its plugins expose is closed (SPEC 3.2). */
const OPEN_PATHS = new Set([
  '/sign-up/email',
  '/sign-in/email',
  '/sign-in/social',
  '/sign-out',
  '/get-session',
  '/email-otp/request-password-reset',
  '/email-otp/reset-password',
]);

export const GUEST_DOMAIN = 'guest.invalid';

export type AuthOptions = {
  baseURL: string;
  secret: string;
  social: SocialProviders;
  mail: Mailer;
  /** Tests run many logins from one address. */
  limits?: boolean;
};

/** The user may have an email account (not only Apple/Google, and not a guest). */
async function emailUser(db: AppDb, email: string) {
  const [row] = await db
    .select({ id: schema.users.id, locale: schema.users.locale })
    .from(schema.users)
    .innerJoin(schema.accounts, eq(schema.accounts.userId, schema.users.id))
    .where(
      and(
        eq(schema.users.email, email.toLowerCase()),
        eq(schema.users.isGuest, false),
        eq(schema.accounts.providerId, 'credential'),
      ),
    );
  return row;
}

export function createAuth(db: AppDb, options: AuthOptions) {
  const tooMany = () => new APIError('TOO_MANY_REQUESTS', { code: 'RATE_LIMITED', message: '' });
  const limit = async (what: string, who: string, seconds: number, max: number) => {
    if (options.limits === false) return;
    if (!(await allow(db, options.secret, what, who, seconds, max))) throw tooMany();
  };
  return betterAuth({
    appName: 'Talewalk',
    baseURL: options.baseURL,
    secret: options.secret,
    basePath: '/api/auth',
    // A database error holds the query's parameters (emails, hashes): nothing of it is logged.
    logger: { disabled: true },
    onAPIError: { throw: true },
    trustedOrigins: ['talewalk://'],
    database: drizzleAdapter(db, { provider: 'pg', usePlural: true, schema }),
    socialProviders: options.social,
    // Our own limits are counted in the database (below); the built-in ones live in memory.
    rateLimit: { enabled: false },
    plugins: [
      expo(),
      emailOTP({
        storeOTP: 'hashed',
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 3,
        disableSignUp: true,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== 'forget-password') return;
          const user = await emailUser(db, email);
          if (user) await options.mail({ to: email, ...resetMail(user.locale, otp) });
        },
      }),
    ],
    account: {
      // Emails are not verified, so linking by email would allow account takeover.
      accountLinking: { enabled: true, disableImplicitLinking: true },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      autoSignIn: true,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      async onPasswordReset({ user }) {
        await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
      },
    },
    session: { expiresIn: 180 * 24 * 3600, updateAge: 24 * 3600 },
    user: {
      additionalFields: {
        locale: { type: 'string', required: false, input: false },
        isGuest: { type: 'boolean', required: false, input: false },
        ageConfirmedAt: { type: 'date', required: false, input: false },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // No request = our own server code (POST /api/guest).
        if (!ctx.request) return;
        if (!OPEN_PATHS.has(ctx.path)) throw new APIError('NOT_FOUND');
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        const email = typeof body['email'] === 'string' ? body['email'].toLowerCase() : '';
        const ip = clientIp(ctx.request.headers);
        if (email.endsWith(`@${GUEST_DOMAIN}`)) throw new APIError('BAD_REQUEST');
        switch (ctx.path) {
          case '/sign-up/email':
            await limit('signup-ip', ip, 3600, 10);
            if (body['ageConfirmed'] !== true) {
              throw new APIError('BAD_REQUEST', { code: 'AGE_REQUIRED', message: '' });
            }
            break;
          case '/sign-in/email':
            await limit('signin-ip', ip, 900, 30);
            await limit('signin-email', email, 900, 10);
            break;
          case '/sign-in/social':
            // Native ID tokens only; the browser redirect flow is not used.
            if (!body['idToken']) throw new APIError('BAD_REQUEST');
            await limit('social-ip', ip, 900, 30);
            break;
          case '/email-otp/request-password-reset':
            await limit('reset-ip', ip, 3600, 10);
            await limit('reset-email', email, 3600, 3);
            break;
          case '/email-otp/reset-password':
            await limit('newpass-ip', ip, 3600, 20);
            await limit('newpass-email', email, 3600, 10);
            // Apple/Google users must not get a password this way.
            if (!(await emailUser(db, email))) {
              throw new APIError('BAD_REQUEST', { code: 'INVALID_OTP', message: '' });
            }
            break;
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => ({
            data: {
              ...user,
              // Apple sends the name only the first time, or not at all.
              name: fallbackName(user.name, user.email),
              image: null,
              ageConfirmedAt: ctx?.path === '/sign-up/email' ? new Date() : null,
            },
          }),
        },
      },
      // Not needed, so not stored.
      session: {
        create: { before: async (s) => ({ data: { ...s, ipAddress: null, userAgent: null } }) },
      },
      // Provider tokens are not needed after the ID token is verified.
      account: {
        create: {
          before: async (a) => ({
            data: { ...a, accessToken: null, refreshToken: null, idToken: null },
          }),
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
