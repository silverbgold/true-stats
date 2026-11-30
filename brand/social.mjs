// Renders the social media images from the SVG masters (needs Playwright + Chromium).
//   node brand/social.mjs   -> brand/social/*.png
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'social');
mkdirSync(out, { recursive: true });

const NIGHT = '#0B1F17', GREEN = '#2EE58A', WHITE = '#F2F7F4', MUTED = '#9DB8A8';
const inner = (file, fill) =>
  readFileSync(join(here, 'svg', file), 'utf8')
    .replace(/<\?xml[^>]*>/, '')
    .replace(/<title>.*?<\/title>/, '')
    .replace(/fill="#000"/g, `fill="${fill}"`);
const crest = (size) => inner('truestats-symbol.svg', GREEN).replace('<svg ', `<svg style="width:${size}px;height:${size}px;display:block" `);
const wordmark = (height) => inner('truestats-wordmark.svg', WHITE).replace(/width="\d+" height="\d+"/, `height="${height}"`);

// 45° stripes that echo the check mark, fading in from the right.
const stripes = `background:
  linear-gradient(90deg, ${NIGHT} 35%, rgba(11,31,23,0.6) 70%, rgba(11,31,23,0.2)),
  repeating-linear-gradient(-45deg, #12301F 0 18px, ${NIGHT} 18px 44px);`;

const page = (w, h, body, bg = stripes) => `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${NIGHT}}
  body{${bg};font-family:Inter,sans-serif;color:${WHITE};display:flex;align-items:center;justify-content:center}
  .lockup{display:flex;align-items:center;gap:var(--gap)}
  .tag{font-weight:700;color:${GREEN};margin:0}
  .sub{font-weight:500;color:${MUTED};margin:0}
  .url{font-weight:700;color:${WHITE};opacity:.9}
</style></head><body>${body}</body></html>`;

const banner = (w, h, s) =>
  page(w, h, `<div style="display:flex;flex-direction:column;gap:${18 * s}px;transform:translateX(${40 * s}px)">
    <div class="lockup" style="--gap:${28 * s}px">${crest(170 * s)}${wordmark(62 * s)}</div>
    <p class="tag" style="font-size:${32 * s}px;margin-left:${6 * s}px">No spin. Just the true numbers.</p>
    <p class="sub" style="font-size:${21 * s}px;margin-left:${6 * s}px">Football stats and rankings for the Brasileirão and Europe's top leagues.</p>
    <p class="url" style="font-size:${20 * s}px;margin:${6 * s}px 0 0 ${6 * s}px">truestats.app · @truestats</p>
  </div>`);

const jobs = [
  // Profile picture: crest kept inside the circle crop every platform applies.
  ['profile-1080.png', 1080, 1080, page(1080, 1080, `<div style="transform:translate(-8px,-6px)">${crest(860)}</div>`, `background:${NIGHT}`)],
  ['x-header-1500x500.png', 1500, 500, banner(1500, 500, 1)],
  ['facebook-cover-1640x624.png', 1640, 624, banner(1640, 624, 1.1)],
  // YouTube: everything inside the 1546×423 centre area that shows on every device.
  ['youtube-banner-2560x1440.png', 2560, 1440, banner(2560, 1440, 1.25)],
  ['linkedin-banner-1584x396.png', 1584, 396, banner(1584, 396, 0.82)],
];

const browser = await chromium.launch();
for (const [name, w, h, html] of jobs) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.screenshot({ path: join(out, name) });
  await p.close();
  console.log('wrote', `brand/social/${name}`);
}
await browser.close();
