import { ApiError, createApi, sessionCookie } from './api';

const make = (res: Partial<Response> & { json?: () => Promise<unknown> }, cookie = 'a=b') => {
  const deps = {
    baseUrl: 'https://x',
    cookie: () => cookie,
    onCookie: jest.fn(),
    onUnauthorized: jest.fn(),
    generation: jest.fn(() => 1),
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

test('an answer from an earlier session is thrown away and never signs out', async () => {
  const { api, deps } = make({ ok: false, status: 401 });
  deps.generation.mockReturnValueOnce(1).mockReturnValue(2);
  await expect(api.game()).rejects.toMatchObject({ code: 'STALE' });
  expect(deps.onUnauthorized).not.toHaveBeenCalled();
});

test('a captured sign-in leaves the active session alone', async () => {
  const { api, deps } = make({
    ok: true,
    status: 200,
    headers: new Headers({ 'set-cookie': 'better-auth.session_token=new' }),
  });
  const capture = jest.fn();
  await api.signIn({ email: 'a', password: 'b' }, capture);
  expect(capture).toHaveBeenCalledWith('better-auth.session_token=new');
  expect(deps.onCookie).not.toHaveBeenCalled();
  expect(((deps.fetch.mock.calls[0] as unknown[])[1] as RequestInit).headers).not.toHaveProperty(
    'Cookie',
  );
});

test('no connection is status 0', async () => {
  const { api, deps } = make({});
  deps.fetch.mockRejectedValueOnce(new Error('offline') as never);
  await expect(api.game()).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
});

// With Expo's own multipart code: the first TestFlight build sent { uri } parts, which it refuses.
test('a recording becomes a multipart body that Expo’s fetch can send', async () => {
  const { convertFormDataAsync } = jest.requireActual('expo/src/winter/fetch/convertFormData');
  // The phone's FormData (React Native's with Expo's patch), not Node's.
  const RN = jest.requireActual('react-native/Libraries/Network/FormData').default;
  jest.requireActual('expo/src/winter/FormData').installFormDataPatch(RN);
  const node = globalThis.FormData;
  globalThis.FormData = RN;
  const { api, deps } = make({
    ok: true,
    status: 200,
    json: async () => ({ transcript: 'x', suggestions: [] }),
  });
  const bytes = new Uint8Array([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70]);
  await api.voice({ name: 'audio.m4a', type: 'audio/mp4', bytes: async () => bytes });
  const body = ((deps.fetch.mock.calls[0] as unknown[])[1] as RequestInit).body;
  const sent = await convertFormDataAsync(body, 'XX');
  globalThis.FormData = node;
  const text = String.fromCharCode(...sent.body);
  expect(text).toContain('name="audio"; filename="audio.m4a"');
  expect(text).toContain('content-type: audio/mp4');
  expect(text).toMatch(/ftyp|RIFF/);
  await expect(
    convertFormDataAsync({ entries: () => [['audio', { uri: 'file:///a.m4a' }]] }, 'XX'),
  ).rejects.toThrow('Unsupported FormDataPart');
});

test('an unreadable recording is not called a lost connection', async () => {
  const { api, deps } = make({});
  const broken = { name: 'a', type: 'b', bytes: async () => Promise.reject(new Error('gone')) };
  await expect(api.voice(broken)).rejects.toThrow('gone');
  expect(deps.fetch).not.toHaveBeenCalled();
});
