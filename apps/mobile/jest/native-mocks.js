// Inert fakes for native modules; tests override them where behaviour matters.
jest.mock('expo-widgets', () => ({
  createWidget: jest.fn(() => ({ updateTimeline: jest.fn(), updateSnapshot: jest.fn() })),
}));
jest.mock(
  '@expo/ui/swift-ui',
  () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? t[k] : () => null) }),
);
jest.mock(
  '@expo/ui/swift-ui/modifiers',
  () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? t[k] : () => null) }),
);

const mockFiles = new Map();
globalThis.__files = mockFiles;
jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc', cache: 'cache' },
  File: class {
    constructor(...p) {
      this.uri = p.join('/');
    }
    get exists() {
      return globalThis.__files.has(this.uri);
    }
    create() {
      globalThis.__files.set(this.uri, '');
    }
    write(s) {
      globalThis.__files.set(this.uri, s);
    }
    textSync() {
      return globalThis.__files.get(this.uri);
    }
    delete() {
      globalThis.__files.delete(this.uri);
    }
  },
}));
jest.mock('expo-secure-store', () => {
  const m = new Map();
  return {
    getItemAsync: async (k) => m.get(k) ?? null,
    setItemAsync: async (k, v) => void m.set(k, v),
    deleteItemAsync: async (k) => void m.delete(k),
  };
});
jest.mock('expo-haptics', () => ({
  selectionAsync: async () => undefined,
  impactAsync: async () => undefined,
  notificationAsync: async () => undefined,
  ImpactFeedbackStyle: {},
  NotificationFeedbackType: {},
}));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: false })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
}));
jest.mock('expo-audio', () => {
  const recorder = {
    uri: 'file:///a.m4a',
    prepareToRecordAsync: async () => undefined,
    record: () => undefined,
    stop: async () => undefined,
  };
  return {
    useAudioRecorder: () => recorder,
    getRecordingPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
    setAudioModeAsync: async () => undefined,
    AudioQuality: {},
    IOSOutputFormat: {},
  };
});
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-apple-authentication', () => ({
  AppleAuthenticationButton: () => null,
  AppleAuthenticationButtonType: {},
  AppleAuthenticationButtonStyle: {},
}));
jest.mock('@shopify/react-native-skia', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    Canvas: (p) => React.createElement(View, { style: p.style }),
    Group: () => null,
    Path: () => null,
    Circle: () => null,
    Picture: () => null,
    createPicture: () => ({}),
    Skia: {},
    PaintStyle: {},
    StrokeCap: {},
  };
});
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const pass = (v) => v;
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: () => true,
    useSharedValue: (value) => ({ value }),
    useDerivedValue: (f) => ({ value: f() }),
    useAnimatedStyle: () => ({}),
    withTiming: pass,
    withSpring: pass,
    withSequence: pass,
    withDecay: pass,
    cancelAnimation: () => undefined,
    runOnJS: (f) => f,
    Easing: { inOut: pass, quad: pass },
  };
});
jest.mock('react-native-gesture-handler', () => {
  const chain = new Proxy({}, { get: () => () => chain });
  const { View } = require('react-native');
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }) => children,
    Gesture: new Proxy({}, { get: () => () => chain }),
  };
});
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { __esModule: true, default: ({ children }) => React.createElement(View, null, children) };
});
jest.mock('@react-native-segmented-control/segmented-control', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('expo-router', () => {
  const React = require('react');
  const Stack = () => null;
  Stack.Screen = () => null;
  return {
    router: {
      push: jest.fn(),
      back: jest.fn(),
      replace: jest.fn(),
      dismissAll: jest.fn(),
      canGoBack: () => true,
    },
    Stack,
    useLocalSearchParams: () => ({}),
    useFocusEffect: (f) => React.useEffect(f, [f]),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
