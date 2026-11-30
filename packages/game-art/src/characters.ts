import type { Shape } from './colors.js';

export type Pose = 'idle' | 'walk' | 'cheer' | 'rest';
export const CHARACTER_SIZE = 120;

const circle = (x: number, y: number, rad: number, ry = rad) =>
  `M${x - rad} ${y}a${rad} ${ry} 0 1 0 ${rad * 2} 0a${rad} ${ry} 0 1 0 ${-rad * 2} 0Z`;
const tri = (a: number, b: number, c: number, d: number, e: number, f: number) =>
  `M${a} ${b}L${c} ${d}L${e} ${f}Z`;

const DARK = '#2a2f36';
const CREAM = '#fff3df';

/** Simple original figures in a 120 × 120 box, built from a few round shapes. */
export function characterShapes(type: string, color: string, pose: Pose): Shape[] {
  const rest = pose === 'rest';
  const dy = rest ? 14 : 0;
  const out: Shape[] = [{ d: circle(60, 112, 30, 5), fill: '#000000', opacity: 0.15 }];

  // Feet: apart while walking.
  const step = pose === 'walk' ? 7 : 0;
  out.push(
    { d: circle(50 - step, 108, 8, 5), fill: DARK },
    { d: circle(70 + step, 108, 8, 5), fill: DARK },
  );

  if (type === 'fox') {
    out.push({ d: `M84 ${96}C112 98 116 70 102 62C104 78 96 84 82 84Z`, fill: color });
    out.push({ d: circle(103, 66, 6), fill: CREAM });
  }
  if (type === 'hare') out.push({ d: circle(86, 98, 8), fill: CREAM });

  // Body, with a scarf in the same colour family on top.
  out.push({ d: circle(60, 86 + dy / 2, 26, 24 - dy / 2), fill: color });
  out.push({ d: circle(60, 92 + dy / 2, 15, 15 - dy / 3), fill: CREAM, opacity: 0.85 });
  if (pose === 'cheer')
    out.push({ d: circle(31, 64, 7, 12), fill: color }, { d: circle(89, 64, 7, 12), fill: color });
  else if (!rest)
    out.push({ d: circle(35, 86, 6, 11), fill: color }, { d: circle(85, 86, 6, 11), fill: color });

  // Ears behind the head.
  const h = 46 + dy;
  if (type === 'fox')
    out.push(
      { d: tri(34, h - 10, 38, h - 42, 58, h - 22), fill: color },
      { d: tri(86, h - 10, 82, h - 42, 62, h - 22), fill: color },
      { d: tri(40, h - 14, 42, h - 32, 52, h - 22), fill: DARK },
      { d: tri(80, h - 14, 78, h - 32, 68, h - 22), fill: DARK },
    );
  if (type === 'owl')
    out.push(
      { d: tri(34, h - 12, 32, h - 36, 54, h - 22), fill: color },
      { d: tri(86, h - 12, 88, h - 36, 66, h - 22), fill: color },
    );
  if (type === 'bear')
    out.push(
      { d: circle(38, h - 22, 11), fill: color },
      { d: circle(82, h - 22, 11), fill: color },
      { d: circle(38, h - 22, 5), fill: CREAM, opacity: 0.6 },
      { d: circle(82, h - 22, 5), fill: CREAM, opacity: 0.6 },
    );
  if (type === 'hare')
    out.push(
      { d: circle(48, h - 32, 7, 22), fill: color },
      { d: circle(72, h - 32, 7, 22), fill: color },
      { d: circle(48, h - 32, 3, 15), fill: CREAM, opacity: 0.6 },
      { d: circle(72, h - 32, 3, 15), fill: CREAM, opacity: 0.6 },
    );

  // Head and face.
  out.push({ d: circle(60, h, 30, 27), fill: color });
  if (type === 'owl') {
    out.push({ d: circle(48, h - 2, 13), fill: CREAM }, { d: circle(72, h - 2, 13), fill: CREAM });
    out.push({ d: tri(54, h + 8, 66, h + 8, 60, h + 18), fill: '#e0a13c' });
  } else {
    out.push({ d: circle(60, h + 11, 15, 11), fill: CREAM });
    out.push({ d: circle(60, h + 6, 4.5, 3.5), fill: DARK });
  }
  const eye = (x: number) =>
    rest ? circle(x, h - 2, 5, 1.2) : circle(x, h - 2, pose === 'cheer' ? 5 : 4);
  out.push({ d: eye(48), fill: DARK }, { d: eye(72), fill: DARK });
  // Scarf.
  out.push({
    d: `M38 ${h + 22}Q60 ${h + 36} 82 ${h + 22}L80 ${h + 32}Q60 ${h + 44} 40 ${h + 32}Z`,
    fill: '#f3b562',
  });
  return out;
}
