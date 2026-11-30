import { Gauge, HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  containerBackground,
  font,
  foregroundStyle,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  privacySensitive,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
// Types only: the build-time layout registry replaces every other import with an empty module.
import type { WidgetProps } from './widget-data';

/**
 * The function is serialised and runs in the widget extension: no hooks, imports or outer values.
 * All texts come in as props. Numbers and names are privacySensitive (redacted while locked).
 */
const TodayWidget = (props: WidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const night = '#14343a';
  const ink = '#fff6e5';
  const muted = '#b9d0cc';
  const sun = '#f3b562';
  const family = environment.widgetFamily ?? 'systemSmall';
  const lock = family.startsWith('accessory');
  const root = [widgetURL(props.openUrl), containerBackground(lock ? 'clear' : night, 'widget')];

  if (!props.ready) {
    return (
      <VStack modifiers={[...root, accessibilityLabel(props.emptyText)]}>
        <Text
          modifiers={[
            font({ textStyle: 'headline' }),
            foregroundStyle(lock ? 'primary' : ink),
            minimumScaleFactor(0.6),
          ]}
        >
          {props.emptyText}
        </Text>
      </VStack>
    );
  }

  if (family === 'accessoryCircular') {
    return (
      <VStack modifiers={[...root, accessibilityLabel(props.summary), privacySensitive()]}>
        {props.progress !== undefined ? (
          <Gauge
            value={props.progress}
            modifiers={[gaugeStyle('circularCapacity'), privacySensitive()]}
            currentValueLabel={<Text modifiers={[privacySensitive()]}>{props.done}</Text>}
          />
        ) : (
          <Text modifiers={[privacySensitive()]}>{props.streak}</Text>
        )}
      </VStack>
    );
  }

  const ring = (
    <VStack
      alignment="leading"
      spacing={4}
      modifiers={[accessibilityLabel(props.summary), privacySensitive()]}
    >
      {props.progress !== undefined ? (
        <Gauge
          value={props.progress}
          modifiers={[gaugeStyle('circularCapacity'), tint(sun), privacySensitive()]}
          currentValueLabel={
            <Text modifiers={[foregroundStyle(ink), privacySensitive()]}>{props.done}</Text>
          }
        />
      ) : (
        <Text modifiers={[font({ textStyle: 'title' }), foregroundStyle(ink), privacySensitive()]}>
          {props.title}
        </Text>
      )}
      <Spacer />
      <Text
        modifiers={[
          font({ textStyle: 'subheadline', weight: 'semibold' }),
          foregroundStyle(ink),
          lineLimit(1),
          minimumScaleFactor(0.7),
          privacySensitive(),
        ]}
      >
        {props.streak}
      </Text>
    </VStack>
  );

  if (family === 'systemMedium') {
    return (
      <HStack spacing={16} modifiers={root}>
        {ring}
        <VStack alignment="leading" spacing={4}>
          <Text modifiers={[font({ textStyle: 'caption' }), foregroundStyle(muted)]}>
            {props.title}
          </Text>
          <Text
            modifiers={[
              font({ textStyle: 'headline' }),
              foregroundStyle(ink),
              lineLimit(3),
              minimumScaleFactor(0.7),
              privacySensitive(),
            ]}
          >
            {props.next}
          </Text>
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  return (
    <HStack modifiers={root}>
      {ring}
      <Spacer />
    </HStack>
  );
};

export const INITIAL_WIDGET_PROPS: WidgetProps = {
  ready: false,
  done: '',
  streak: '',
  next: '',
  title: 'Talewalk',
  emptyText: 'Talewalk',
  summary: 'Talewalk',
  openUrl: 'talewalk://',
};

/** Contains a native failure in here: Metro reports errors from module loading as fatal. */
function register() {
  try {
    return createWidget('TalewalkToday', TodayWidget, INITIAL_WIDGET_PROPS);
  } catch {
    return null;
  }
}

export default register();
