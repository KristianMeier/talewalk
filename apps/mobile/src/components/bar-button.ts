import type { SFSymbol } from 'expo-symbols';

/**
 * A button in the navigation bar, drawn by the system. Our own views there (headerLeft/headerRight)
 * left a loop in the bar's accessibility tree when a sheet was removed, which froze the app for
 * anything that reads the tree: VoiceOver and UI tests.
 */
export const barButton = (label: string, symbol: SFSymbol, onPress: () => void) => () => [
  {
    type: 'button' as const,
    label,
    accessibilityLabel: label,
    icon: { type: 'sfSymbol' as const, name: symbol },
    onPress,
  },
];
