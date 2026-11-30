import { addDays, type GameResponse } from '@talewalk/shared';

/** Everything the widget shows. Optional fields are left out, never null (NSNull crashes). */
export type WidgetProps = {
  ready: boolean;
  done: string;
  progress?: number;
  streak: string;
  next: string;
  title: string;
  emptyText: string;
  summary: string;
  openUrl: string;
};

export type WidgetTexts = {
  title: string;
  empty: string;
  allDone: string;
  nothingPlanned: string;
  streak: (n: number) => string;
  summary: (done: number, planned: number, streak: number) => string;
};

export const WIDGET_URL = 'talewalk://';

export function emptyWidgetProps(t: Pick<WidgetTexts, 'title' | 'empty'>): WidgetProps {
  return {
    ready: false,
    done: '',
    streak: '',
    next: '',
    title: t.title,
    emptyText: t.empty,
    summary: t.empty,
    openUrl: WIDGET_URL,
  };
}

export function widgetProps(game: GameResponse, t: WidgetTexts): WidgetProps {
  const day = game.days.find((d) => d.date === game.today);
  const fixed = (day?.plan ?? []).filter((p) => p.perWeek === undefined);
  const checked = new Set((day?.checkins ?? []).map((c) => c.habitId));
  const done = fixed.filter((p) => checked.has(p.id)).length;
  const nextId = day?.plan.find((p) => !checked.has(p.id))?.id;
  const next = game.habits.find((h) => h.id === nextId)?.name;
  const planned = fixed.length;
  return {
    ready: true,
    done: `${done}/${planned}`,
    ...(planned ? { progress: done / planned } : {}),
    streak: t.streak(game.state.streak),
    next: next ?? (day?.plan.length ? t.allDone : t.nothingPlanned),
    title: t.title,
    emptyText: t.empty,
    summary: t.summary(done, planned, game.state.streak),
    openUrl: WIDGET_URL,
  };
}

export type WidgetEntry = { date: Date; props: WidgetProps };

/** Now, and an empty widget from the next midnight, so it never shows yesterday as today. */
export function widgetTimeline(
  game: GameResponse,
  t: WidgetTexts,
  now = new Date(),
): WidgetEntry[] {
  const [y, m, d] = addDays(game.today, 1).split('-').map(Number);
  const midnight = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
  return [
    { date: now, props: widgetProps(game, t) },
    { date: midnight, props: emptyWidgetProps({ title: t.title, empty: t.empty }) },
  ];
}
