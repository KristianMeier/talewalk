import { BRAND, type Shape } from './colors.js';

/** The Coast Path: a tall map, walked from the fishing village (bottom) to the lighthouse (top). */
export const MAP = { width: 1000, height: 5000, stages: 66 } as const;

const r = (n: number) => Math.round(n * 10) / 10;

/** Where a stage is on the map. Stage 0 is the village pier. Fractions lie between two stages. */
export function stagePoint(stage: number): { x: number; y: number } {
  const t = Math.max(0, Math.min(MAP.stages, stage)) / MAP.stages;
  const y = MAP.height - 300 - t * (MAP.height - 780);
  const x = 560 + 210 * Math.sin(t * Math.PI * 9) + 70 * Math.sin(t * Math.PI * 23 + 1);
  return { x: r(x), y: r(y) };
}

/** The shoreline: sea on the left, land on the right. */
const shore = (y: number) => 225 + 75 * Math.sin(y / 260) + 30 * Math.sin(y / 97 + 2);

const circle = (x: number, y: number, rad: number) =>
  `M${r(x - rad)} ${r(y)}a${rad} ${rad} 0 1 0 ${rad * 2} 0a${rad} ${rad} 0 1 0 ${-rad * 2} 0Z`;
const poly = (...points: [number, number][]) =>
  `M${points.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')}Z`;
const rect = (x: number, y: number, w: number, h: number) =>
  poly([x, y], [x + w, y], [x + w, y + h], [x, y + h]);

function band(offset: number): string {
  let d = `M${MAP.width} 0`;
  for (let y = 0; y <= MAP.height; y += 25) d += `L${r(shore(y) + offset)} ${y}`;
  return `${d}L${MAP.width} ${MAP.height}Z`;
}

/** A small repeatable "random", so the map is the same everywhere. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const house = (x: number, y: number, wall: string, roof: string): Shape[] => [
  { d: rect(x, y, 110, 80), fill: wall },
  { d: poly([x - 14, y], [x + 55, y - 62], [x + 124, y]), fill: roof },
  { d: rect(x + 22, y + 24, 24, 24), fill: BRAND.glow },
  { d: rect(x + 66, y + 30, 26, 50), fill: BRAND.wood },
];

const pine = (x: number, y: number, s: number): Shape[] => [
  { d: rect(x - 5 * s, y, 10 * s, 22 * s), fill: BRAND.wood },
  { d: poly([x - 34 * s, y], [x, y - 60 * s], [x + 34 * s, y]), fill: '#4d7458' },
  { d: poly([x - 26 * s, y - 32 * s], [x, y - 86 * s], [x + 26 * s, y - 32 * s]), fill: '#5a8563' },
];

const boat = (x: number, y: number, sail: string): Shape[] => [
  { d: poly([x - 46, y], [x + 46, y], [x + 28, y + 26], [x - 30, y + 26]), fill: BRAND.wood },
  { d: poly([x - 2, y - 6], [x - 2, y - 84], [x + 42, y - 6]), fill: sail },
];

export function lighthouse(x: number, y: number): Shape[] {
  return [
    { d: poly([x - 60, y], [x - 40, y - 300], [x + 40, y - 300], [x + 60, y]), fill: BRAND.chalk },
    {
      d: poly([x - 51, y - 130], [x - 45, y - 220], [x + 45, y - 220], [x + 51, y - 130]),
      fill: BRAND.coral,
    },
    { d: rect(x - 58, y - 326, 116, 28), fill: BRAND.ink },
    { d: rect(x - 34, y - 386, 68, 62), fill: BRAND.glow },
    { d: poly([x - 50, y - 384], [x, y - 440], [x + 50, y - 384]), fill: BRAND.coral },
  ];
}

/** Everything that never moves, drawn back to front. */
export function coastShapes(): Shape[] {
  const out: Shape[] = [
    { d: rect(0, 0, MAP.width, MAP.height), fill: BRAND.sea },
    { d: band(-70), fill: BRAND.seaLight },
    { d: band(-26), fill: BRAND.foam, opacity: 0.7 },
    { d: band(0), fill: BRAND.sand },
    { d: band(120), fill: BRAND.grass },
  ];
  for (let i = 0; i < 46; i++) {
    const y = 120 + i * 106;
    out.push({
      d: circle(780 + 190 * noise(i), y, 40 + 60 * noise(i + 50)),
      fill: BRAND.grassDark,
      opacity: 0.35,
    });
    if (noise(i + 9) > 0.45) {
      out.push({
        d: circle(430 + 480 * noise(i + 3), y + 30, 12 + 14 * noise(i + 7)),
        fill: BRAND.heather,
        opacity: 0.55,
      });
    }
  }
  for (let i = 0; i < 26; i++) {
    const y = 260 + i * 176;
    out.push({
      d: `M${r(30 + 90 * noise(i))} ${y}q22 -16 44 0t44 0`,
      fill: BRAND.foam,
      opacity: 0.5,
    });
  }
  for (let i = 0; i < 40; i++) {
    const y = 640 + i * 96;
    const x = 860 + 120 * noise(i + 30);
    out.push(...pine(x, y, 0.8 + 0.5 * noise(i + 70)));
  }
  out.push(
    ...boat(90, 4540, BRAND.chalk),
    ...boat(110, 3300, BRAND.sun),
    ...boat(80, 1900, BRAND.coral),
  );
  // The fishing village.
  out.push({ d: rect(170, 4720, 330, 22), fill: BRAND.wood });
  out.push(
    ...house(640, 4730, '#c8d7cf', BRAND.coral),
    ...house(800, 4660, BRAND.chalk, BRAND.ink),
  );
  out.push(...house(820, 4830, '#e7c9a0', '#7a4a3a'));
  // Along the way: a boathouse, a chapel, a mill cottage.
  out.push(
    ...house(150, 3560, '#b5543f', BRAND.ink),
    ...house(850, 2520, BRAND.chalk, '#7a4a3a'),
    ...house(170, 1500, '#c8d7cf', BRAND.coral),
  );
  // The headland and the lighthouse.
  const top = stagePoint(MAP.stages);
  out.push({ d: circle(top.x + 190, top.y - 40, 170), fill: BRAND.grassDark });
  out.push(...lighthouse(top.x + 190, top.y - 10));
  return out;
}

export type Dot = { stage: number; x: number; y: number };
export const stageDots = (): Dot[] =>
  Array.from({ length: MAP.stages }, (_, i) => ({ stage: i + 1, ...stagePoint(i + 1) }));

/** The trail as one path, from one stage to another. */
export function trailPath(from: number, to: number): string {
  let d = '';
  for (let s = from; s <= to + 1e-9; s += 0.1) {
    const p = stagePoint(s);
    d += `${d ? 'L' : 'M'}${p.x} ${p.y}`;
  }
  return d || 'M0 0';
}

/** Mist over everything that has not been reached: soft puffs above the current stage. */
export function fogShapes(stage: number): Shape[] {
  if (stage >= MAP.stages) return [];
  const edge = stagePoint(stage).y - 170;
  if (edge <= 0) return [];
  const out: Shape[] = [{ d: rect(0, 0, MAP.width, edge), fill: '#e6ecec', opacity: 0.78 }];
  for (let i = 0; i < 9; i++) {
    out.push({
      d: circle(i * 125, edge + 20 * Math.sin(i * 2.1), 90 + 26 * noise(i)),
      fill: '#e6ecec',
      opacity: 0.5,
    });
  }
  return out;
}

/** A static picture of the map as SVG, for the website. */
export function mapSvg(opts: { stage: number; y: number; height: number; label: string }): string {
  const path = (s: Shape) =>
    `<path d="${s.d}" fill="${s.fill}"${s.opacity === undefined ? '' : ` opacity="${s.opacity}"`}/>`;
  const dots = stageDots().map(
    (p) =>
      `<circle cx="${p.x}" cy="${p.y}" r="13" fill="${p.stage <= opts.stage ? BRAND.coral : BRAND.chalk}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${opts.label}" viewBox="0 ${opts.y} ${MAP.width} ${opts.height}" preserveAspectRatio="xMidYMid slice">${coastShapes().map(path).join('')}<path d="${trailPath(0, MAP.stages)}" fill="none" stroke="${BRAND.sandDark}" stroke-width="16" stroke-linecap="round"/>${dots.join('')}</svg>`;
}
