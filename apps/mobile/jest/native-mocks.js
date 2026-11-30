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
