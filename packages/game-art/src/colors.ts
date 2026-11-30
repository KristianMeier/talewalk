/** Colour tokens shared by the app and the website. */
export const BRAND = {
  night: '#14343a',
  sea: '#2c5f63',
  seaLight: '#3f7f78',
  foam: '#a9cfc6',
  sand: '#f1dfb8',
  sandDark: '#dcc08a',
  grass: '#9fb774',
  grassDark: '#7c9a5b',
  heather: '#a77a9c',
  sun: '#f3b562',
  glow: '#ffe3a8',
  coral: '#d9603b',
  chalk: '#fff8ea',
  wood: '#8a6246',
  ink: '#2a3a4a',
} as const;

export const CHARACTER_COLORS = {
  amber: '#d98a3d',
  coral: '#c9573b',
  teal: '#2f7f7c',
  indigo: '#4b56a0',
  moss: '#66803f',
  plum: '#85496f',
} as const;

export type Shape = { d: string; fill: string; opacity?: number };
