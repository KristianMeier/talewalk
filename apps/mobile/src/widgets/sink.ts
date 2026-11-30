import type { WidgetEntry, WidgetProps } from './widget-data';

type Widget = { updateTimeline(e: WidgetEntry[]): void; updateSnapshot(p: WidgetProps): void };

let widget: Widget | null | undefined;

/** Loaded the first time it is needed, never at app start. The widget is an extra: it may fail. */
function load(): Widget | null {
  if (widget === undefined) {
    widget = (require('./today-widget') as { default: Widget | null }).default;
  }
  return widget;
}

export const widgetSink = {
  timeline(entries: WidgetEntry[]) {
    try {
      load()?.updateTimeline(entries);
    } catch {
      // Keeps its last data.
    }
  },
  snapshot(props: WidgetProps) {
    try {
      load()?.updateSnapshot(props);
    } catch {
      // Keeps its last data.
    }
  },
};
