import Native from '@react-native-segmented-control/segmented-control';
import type { ComponentType } from 'react';

type Props = {
  values: string[];
  selectedIndex: number;
  onChange: (e: { nativeEvent: { selectedSegmentIndex: number } }) => void;
};

/** The system's segmented control. Its own types do not match React Native 0.88's. */
export const SegmentedControl = Native as unknown as ComponentType<Props>;
