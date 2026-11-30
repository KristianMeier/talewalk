import type { ErrorCode } from '@talewalk/shared';
import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import type * as z from 'zod/mini';

/** An error the client understands. The app has the texts (i18n), so only a code is sent. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
  ) {
    super(code);
  }
}

export function parseBody<T extends z.ZodMiniType>(schema: T, req: Request): z.infer<T> {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) throw new HttpError(400, 'BAD_REQUEST');
  return parsed.data as z.infer<T>;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function idParam(req: Request): string {
  const id = String(req.params['id'] ?? '');
  if (!UUID.test(id)) throw new HttpError(404, 'NOT_FOUND');
  return id;
}

export type Authed = { userId: string; isGuest: boolean; email: string };
export const authed = (res: Response): Authed => res.locals['user'] as Authed;

export function clientIp(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get('x-vercel-forwarded-for') ?? headers.get('x-forwarded-for') ?? '';
  return forwarded.split(',')[0]?.trim() || 'local';
}
export const ipOf = (req: Request): string =>
  clientIp({ get: (name) => (req.headers[name] as string | undefined) ?? null });

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND' } });
};

export const onError: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code } });
    return;
  }
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: { code: 'BAD_REQUEST' } });
    return;
  }
  // The name only: a database error message can contain the user's own text.
  console.error('Unhandled error:', err instanceof Error ? err.name : typeof err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR' } });
};
