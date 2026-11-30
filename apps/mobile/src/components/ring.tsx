import { Canvas, Circle, Path } from '@shopify/react-native-skia';
import { BRAND } from '@talewalk/game-art';
import { type ReactNode, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/** The day's ring. Animates to its value, or jumps there with Reduce Motion. */
export function Ring(p: { value: number; size?: number; label: string; children?: ReactNode }) {
  const size = p.size ?? 132;
  const width = 14;
  const reduce = useReducedMotion();
  const end = useSharedValue(reduce ? p.value : 0);
  useEffect(() => {
    end.value = reduce ? p.value : withTiming(p.value, { duration: 500 });
  }, [p.value, reduce, end]);
  const path = useMemo(() => {
    const r = size / 2 - width / 2;
    // A full circle from the top, as two half arcs.
    return `M${size / 2} ${width / 2}A${r} ${r} 0 1 1 ${size / 2} ${size - width / 2}A${r} ${r} 0 1 1 ${size / 2} ${width / 2}`;
  }, [size]);
  return (
    <View accessible accessibilityLabel={p.label} style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - width / 2}
          style="stroke"
          strokeWidth={width}
          color="rgba(255,255,255,0.18)"
        />
        <Path
          path={path}
          style="stroke"
          strokeWidth={width}
          strokeCap="round"
          color={BRAND.sun}
          start={0}
          end={end}
        />
      </Canvas>
      <View style={st.center}>{p.children}</View>
    </View>
  );
}

const st = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
