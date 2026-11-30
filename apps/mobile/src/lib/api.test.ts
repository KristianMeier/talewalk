import { ApiError, createApi, sessionCookie } from './api';

const make = (res: Partial<Response> & { json?: () => Promise<unknown> }, cookie = 'a=b') => {
  const deps = {
    baseUrl: 'https://x',
    cookie: () => cookie,
    onCookie: jest.fn(),
    onUnauthorized: jest.fn(),
    fetch: jest.fn(
      async () => ({ headers: new Headers(), json: async () => null, ...res }) as Response,
    ),
  };
  return { deps, api: createApi(deps as never) };
};

test('finds the session cookie among others, also on https', () => {
  expect(
    sessionCookie('x=1; Path=/, __Secure-better-auth.session_token=abc.d%3D; Path=/; HttpOnly'),
  ).toBe('__Secure-better-auth.session_token=abc.d%3D');
  expect(sessionCookie('better-auth.session_token=; Max-Age=0')).toBeNull();
  expect(sessionCookie(null)).toBeNull();
});

test('stores a new cookie and sends the stored one', async () => {
  const { api, deps } = make({
    ok: true,
    status: 201,
    headers: new Headers({ 'set-cookie': 'better-auth.session_token=t; Path=/' }),
  });
  await api.guest();
  expect(deps.onCookie).toHaveBeenCalledWith('better-auth.session_token=t');
  const init = (deps.fetch.mock.calls[0] as unknown[])[1] as RequestInit;
  expect(init.headers).toMatchObject({ Cookie: 'a=b', 'expo-origin': 'talewalk://' });
});

test('reads both kinds of error codes; only our own 401 signs out', async () => {
  const own = make({
    ok: false,
    status: 401,
    json: async () => ({ error: { code: 'UNAUTHORIZED' } }),
  });
  await expect(own.api.game()).rejects.toEqual(new ApiError(401, 'UNAUTHORIZED'));
  expect(own.deps.onUnauthorized).toHaveBeenCalled();
  const auth = make({
    ok: false,
    status: 401,
    json: async () => ({ code: 'INVALID_EMAIL_OR_PASSWORD' }),
  });
  await expect(auth.api.signIn({ email: 'a', password: 'b' })).rejects.toMatchObject({
    code: 'INVALID_EMAIL_OR_PASSWORD',
  });
  expect(auth.deps.onUnauthorized).not.toHaveBeenCalled();
});

test('no connection is status 0', async () => {
  const { api, deps } = make({});
  deps.fetch.mockRejectedValueOnce(new Error('offline') as never);
  await expect(api.game()).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
});
