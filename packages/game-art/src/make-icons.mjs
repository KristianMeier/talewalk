// Run: node packages/game-art/src/make-icons.mjs – writes the app icon and splash (original art).
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const out = (p) => fileURLToPath(new URL(`../../../apps/mobile/assets/${p}`, import.meta.url));

const scene = `
  <path d="M0 700 C200 640 330 760 520 700 S860 620 1024 690 V1024 H0Z" fill="#3f7f78"/>
  <path d="M0 800 C260 730 420 880 640 800 S900 740 1024 790 V1024 H0Z" fill="#2c5f63"/>
  <path d="M180 1000 C300 900 520 930 560 830 C590 750 470 730 520 660" fill="none" stroke="#f6d58a"
    stroke-width="34" stroke-linecap="round" stroke-dasharray="4 72"/>
  <path d="M470 640 L494 330 H586 L610 640Z" fill="#fff8ea"/>
  <path d="M482 490 L489 400 H591 L598 490Z" fill="#d9603b"/>
  <rect x="474" y="300" width="132" height="34" rx="10" fill="#2a3a4a"/>
  <rect x="496" y="230" width="88" height="72" rx="12" fill="#ffd36b"/>
  <path d="M478 232 L540 168 L602 232Z" fill="#d9603b"/>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#f3b562"/>
  <circle cx="770" cy="300" r="120" fill="#ffe3a8"/>${scene}</svg>`;
const splash = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><clipPath id="c"><circle cx="512" cy="512" r="480"/></clipPath></defs>
  <g clip-path="url(#c)"><rect width="1024" height="1024" fill="#f3b562"/>
  <circle cx="770" cy="300" r="120" fill="#ffe3a8"/>${scene}</g></svg>`;

await sharp(Buffer.from(icon))
  .resize(1024)
  .flatten({ background: '#f3b562' })
  .png()
  .toFile(out('icon.png'));
await sharp(Buffer.from(splash)).resize(512).png().toFile(out('splash-icon.png'));
