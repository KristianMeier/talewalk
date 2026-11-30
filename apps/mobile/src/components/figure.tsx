import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { CHARACTER_COLORS, CHARACTER_SIZE, characterShapes, type Pose } from '@talewalk/game-art';
import { useMemo } from 'react';

/** The companion, drawn in Skia from a few original shapes. Decorative: the text says the rest. */
export function Figure(p: { type: string; color: string; pose?: Pose; size?: number }) {
  const size = p.size ?? 96;
  const shapes = useMemo(
    () =>
      characterShapes(
        p.type,
        CHARACTER_COLORS[p.color as keyof typeof CHARACTER_COLORS] ?? CHARACTER_COLORS.amber,
        p.pose ?? 'idle',
      ),
    [p.type, p.color, p.pose],
  );
  return (
    <Canvas style={{ width: size, height: size }} accessible={false}>
      <Group transform={[{ scale: size / CHARACTER_SIZE }]}>
        {shapes.map((s, i) => (
          <Path key={i} path={s.d} color={s.fill} opacity={s.opacity ?? 1} />
        ))}
      </Group>
    </Canvas>
  );
}
