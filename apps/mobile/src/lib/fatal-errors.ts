import { Alert } from 'react-native';
import { DIAGNOSTICS } from './config';

type FatalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): FatalHandler; setGlobalHandler(h: FatalHandler): void };

export const FRIENDLY_TITLE = 'Something went wrong';
export const FRIENDLY_TEXT = 'Close Talewalk and open it again. Your journey is safe.';

/**
 * Release builds: an unhandled JS error shows an alert instead of closing the app. TestFlight
 * crash logs leave out the error text, so diagnostic builds show it; the store build never does.
 * Nothing is sent or stored.
 */
export function installFatalErrorAlert(
  utils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils,
  show: (title: string, message: string) => void = (title, message) => Alert.alert(title, message),
  dev: boolean = __DEV__,
  diagnostics: boolean = DIAGNOSTICS,
): void {
  if (!utils || dev) return;
  const previous = utils.getGlobalHandler();
  let shown = false;
  utils.setGlobalHandler((error, isFatal) => {
    if (!isFatal) return previous(error, isFatal);
    if (shown) return;
    shown = true;
    const e = error as { message?: unknown; stack?: unknown } | null;
    const stack = typeof e?.stack === 'string' ? e.stack.slice(0, 600) : '';
    show(
      FRIENDLY_TITLE,
      diagnostics ? `${String(e?.message ?? error)}\n\n${stack}`.trim() : FRIENDLY_TEXT,
    );
  });
}
