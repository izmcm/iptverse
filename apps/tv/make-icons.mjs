// Draws every IPTVerse icon from one vector mark (a violet play mark orbited by a
// ring, on a dark rounded square), so Samsung, LG and Android match and nothing
// is upscaled:
//   apps/tv/public/icon.png, large-icon.png   LG sizes (80, 130) and the shared default
//   apps/tv/tizen/icon.png                    Samsung, 512 px (tizen-package.mjs)
//   tv-shell/android/app/src/main/res/…       Android launcher icons, splash mark, Fire TV banner
//   apps/tv/docs/banner.png                   README header
//   node apps/tv/make-icons.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../tv-shell/android/app/src/main/res');
const BG = '#100c1c';
const ACCENT = '#b69cff';
// IPTVerse mark: a play triangle orbited by a tilted ring, centred on
// (65, 65) in a 130 box. The ring's back half is dimmed and its front half
// crosses over the play mark, cut out of it by a background-coloured stroke.
const ring = 'transform="rotate(-24 65 65)"';
const mark = `<path d="M17 65 A48 17 0 0 1 113 65" ${ring} fill="none" stroke="${ACCENT}" stroke-width="6" stroke-linecap="round" opacity=".5"/>
<path d="M50 40 L88 65 L50 90 Z" fill="${ACCENT}" stroke="${ACCENT}" stroke-width="5" stroke-linejoin="round"/>
<path d="M113 65 A48 17 0 0 1 17 65" ${ring} fill="none" stroke="${BG}" stroke-width="12" stroke-linecap="round" stroke-dasharray="0 40 60 200"/>
<path d="M113 65 A48 17 0 0 1 17 65" ${ring} fill="none" stroke="${ACCENT}" stroke-width="6" stroke-linecap="round"/>
<circle cx="108" cy="44" r="6" fill="${ACCENT}"/>`;

const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
<rect width="130" height="130" rx="26" fill="${BG}"/>${mark}</svg>`;
const round = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
<circle cx="65" cy="65" r="65" fill="${BG}"/><g transform="translate(10.4 10.4) scale(.84)">${mark}</g></svg>`;
// Adaptive icon foreground: 108 dp canvas, mark inside the 66 dp safe zone.
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">
<g transform="translate(20.2 20.2) scale(.52)">${mark}</g></svg>`;
// Splash: the mark on the loading screen, on its own background.
const bare = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130">
<rect width="130" height="130" rx="26" fill="${BG}"/>${mark}</svg>`;
const banner = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
<rect width="320" height="180" fill="${BG}"/>
<g transform="translate(14 25)">${mark}</g>
<text x="146" y="103" font-family="Helvetica, Arial, sans-serif" font-size="36" font-weight="700" fill="#f1eff6">IPTVerse</text></svg>`;

async function png(svg, size, file, root = out) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    const [w, h] = Array.isArray(size) ? size : [size, size];
    await sharp(Buffer.from(svg), { density: 600 })
        .resize(w, h)
        .png()
        .toFile(path);
}

const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [name, size] of Object.entries(densities)) {
    await png(square, size, `mipmap-${name}/ic_launcher.png`);
    await png(round, size, `mipmap-${name}/ic_launcher_round.png`);
}
await png(foreground, 432, 'drawable-nodpi/launcher_foreground.png');
await png(bare, 240, 'drawable-nodpi/brand_mark.png');
await png(banner, [320, 180], 'drawable/banner.png');
await png(square, 80, 'public/icon.png', here);
await png(square, 130, 'public/large-icon.png', here);
await png(square, 512, 'tizen/icon.png', here);
await png(banner, [640, 360], 'docs/banner.png', here);
console.log('IPTVerse icons written');
