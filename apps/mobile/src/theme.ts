import { DynamicColorIOS, Platform, PlatformColor } from 'react-native';

const system = (name: string, fallback: string) =>
  Platform.OS === 'ios' ? PlatformColor(name) : fallback;

/** Semantic system colours plus one brand colour, so dark mode and contrast settings just work. */
export const C = {
  bg: system('systemGroupedBackground', '#f2f2f7'),
  card: system('secondarySystemGroupedBackground', '#ffffff'),
  text: system('label', '#000000'),
  muted: system('secondaryLabel', '#6c6c70'),
  line: system('separator', '#c6c6c8'),
  fill: system('tertiarySystemFill', '#e9e9eb'),
  red: system('systemRed', '#ff3b30'),
  brand: DynamicColorIOS({ light: '#1f6a68', dark: '#6cc7ba' }),
  onBrand: DynamicColorIOS({ light: '#ffffff', dark: '#0c2523' }),
  warm: DynamicColorIOS({ light: '#fbeacb', dark: '#3b2f1a' }),
};

export const S = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };

const ios = Number.parseInt(String(Platform.Version), 10);

/** Header options for every native stack: large titles on a bar over the scrolling content. */
export const HEADER = {
  headerLargeTitle: true,
  headerTransparent: true,
  ...(ios < 26 ? { headerBlurEffect: 'systemChromeMaterial' as const } : {}),
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerTintColor: C.brand as unknown as string,
  headerTitleStyle: { color: C.text as unknown as string },
  headerLargeTitleStyle: { color: C.text as unknown as string },
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: C.bg },
};
