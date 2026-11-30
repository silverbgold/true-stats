// Renders the app's icon and image assets from the logo masters (needs Playwright + Chromium).
//   node brand/app-assets.mjs   -> assets/*.png (icon, Android adaptive icon, splash, favicon, header logo)
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '..', 'assets');
mkdirSync(join(assets, 'brand'), { recursive: true });

const NIGHT = '#0B1F17', GREEN = '#2EE58A', CHALK = '#F2F7F4';
const svgOf = (file, fill) =>
  readFileSync(join(here, 'svg', file), 'utf8').replace(/<title>.*?<\/title>/, '').replace(/fill="#000"/g, `fill="${fill}"`);
const sized = (svg, css) => svg.replace('<svg ', `<svg style="${css}" `);

const page = (w, h, body, bg) => `<!doctype html><html><head><style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg}}
  body{display:flex;align-items:center;justify-content:center}
</style></head><body>${body}</body></html>`;

// Each job: file, width, height, html, transparent?
const crest = (fill, px, small = false) =>
  sized(svgOf(small ? 'truestats-symbol-small.svg' : 'truestats-symbol.svg', fill), `width:${px}px;height:${px}px;display:block;transform:translateY(-1.5%)`);

// Horizontal logo for the app header: green crest + chalk wordmark, transparent background.
const horizontal = svgOf('truestats-horizontal.svg', GREEN)
  .replace(/(<path fill=")#2EE58A(" d="M[^"]*"\/>)(?![\s\S]*<path)/, `$1${CHALK}$2`);
const [, hw, hh] = horizontal.match(/viewBox="0 0 (\d+) (\d+)"/);
const logoW = 640, logoH = Math.round((logoW * hh) / hw);

const jobs = [
  ['icon.png', 1024, 1024, page(1024, 1024, crest(GREEN, 840), NIGHT), false],
  // Android adaptive icon: the launcher masks the outer third, so the crest stays inside the 66% safe zone.
  ['android-icon-foreground.png', 512, 512, page(512, 512, crest(GREEN, 330), 'transparent'), true],
  ['android-icon-background.png', 512, 512, page(512, 512, '', NIGHT), false],
  ['android-icon-monochrome.png', 432, 432, page(432, 432, crest('#FFFFFF', 280), 'transparent'), true],
  ['splash-icon.png', 1024, 1024, page(1024, 1024, crest(GREEN, 620), 'transparent'), true],
  // Favicon on its own dark tile, so it reads on both light and dark browser tabs.
  ['favicon.png', 48, 48, page(48, 48, `<div style="width:48px;height:48px;border-radius:11px;background:${NIGHT};display:flex;align-items:center;justify-content:center">${crest(GREEN, 46, true)}</div>`, 'transparent'), true],
  ['brand/logo-horizontal.png', logoW, logoH, page(logoW, logoH, sized(horizontal, `width:${logoW}px;height:${logoH}px;display:block`), 'transparent'), true],
];

const browser = await chromium.launch();
for (const [name, w, h, html, transparent] of jobs) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.screenshot({ path: join(assets, name), omitBackground: transparent });
  await p.close();
  console.log('wrote', `assets/${name}`);
}
await browser.close();
