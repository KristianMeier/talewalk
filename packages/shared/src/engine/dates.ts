/** Local calendar dates as "YYYY-MM-DD". Arithmetic is on UTC midnights, so DST never matters. */
const DAY = 86_400_000;

export const toUtc = (date: string): number => Date.parse(`${date}T00:00:00Z`);
export const fromUtc = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export const addDays = (date: string, days: number): string => fromUtc(toUtc(date) + days * DAY);
export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtc(to) - toUtc(from)) / DAY);

/** 1 = Monday … 7 = Sunday. */
export const weekday = (date: string): number => new Date(toUtc(date)).getUTCDay() || 7;
export const mondayOf = (date: string): string => addDays(date, 1 - weekday(date));

export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function parts(at: Date, timeZone: string): Record<string, string> {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });
  return Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value]));
}

/** The user's local date at an instant. */
export function localDateOf(at: Date, timeZone: string): string {
  const p = parts(at, timeZone);
  return `${p['year']}-${p['month']}-${p['day']}`;
}

/** The user's local hour (0–23) at an instant. */
export const localHourOf = (at: Date, timeZone: string): number =>
  Number(parts(at, timeZone)['hour']) % 24;

export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}
