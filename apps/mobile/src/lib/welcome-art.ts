import { BRAND, coastShapes, MAP, type Shape, trailPath } from '@talewalk/game-art';

/** The top of the map: the lighthouse and the last bends of the path. */
export function mapShapesFor(): Shape[] {
  const dots: Shape[] = trailPath(58, MAP.stages)
    .split(/[ML]/)
    .filter(Boolean)
    .filter((_, i) => i % 3 === 0)
    .map((xy) => {
      const [x = 0, y = 0] = xy.split(' ').map(Number);
      return { d: `M${x - 9} ${y}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z`, fill: BRAND.chalk };
    });
  return [...coastShapes(), ...dots];
}
