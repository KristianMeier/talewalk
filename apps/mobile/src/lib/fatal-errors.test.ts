import { FRIENDLY_TEXT, installFatalErrorAlert } from './fatal-errors';

function setup(diagnostics: boolean) {
  let handler: (e: unknown, fatal?: boolean) => void = jest.fn();
  const previous = handler;
  const show = jest.fn();
  installFatalErrorAlert(
    { getGlobalHandler: () => previous, setGlobalHandler: (h) => (handler = h) },
    show,
    false,
    diagnostics,
  );
  return { fire: (e: unknown, fatal: boolean) => handler(e, fatal), show, previous };
}

test('a store build never shows the raw error', () => {
  const { fire, show } = setup(false);
  fire(new Error('secret detail'), true);
  expect(show.mock.calls[0][1]).toBe(FRIENDLY_TEXT);
});

test('a diagnostic build shows the text, once', () => {
  const { fire, show } = setup(true);
  fire(new Error('boom'), true);
  fire(new Error('again'), true);
  expect(show).toHaveBeenCalledTimes(1);
  expect(show.mock.calls[0][1]).toContain('boom');
});

test('non-fatal errors keep the previous handling', () => {
  const { fire, show, previous } = setup(true);
  fire(new Error('soft'), false);
  expect(show).not.toHaveBeenCalled();
  expect(previous).toHaveBeenCalled();
});
