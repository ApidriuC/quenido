import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(APP, 'assets/launch.png');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [WIDTH, HEIGHT, DENSITY] = [430, 932, 3];
const require = createRequire(path.join(APP, 'package.json')), { createServer } = await import(pathToFileURL(require.resolve('vite')).href);

const work = mkdtempSync(path.join(tmpdir(), 'launch-')), shim = path.join(work, 'svg.mjs');
const tags = { Svg: 'svg', G: 'g', Path: 'path', Circle: 'circle', Rect: 'rect', Ellipse: 'ellipse' };
writeFileSync(shim, `const { createElement } = globalThis.dibujo;\n${Object.entries(tags).map(([name, tag]) => `export const ${name} = (props) => createElement('${tag}', props);`).join('\n')}\n`);

globalThis.dibujo = require('react');
const server = await createServer({ root: APP, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null, fs: { strict: false } }, resolve: { alias: { 'react-native-svg': shim } }, oxc: { jsx: { runtime: 'automatic' } }, optimizeDeps: { noDiscovery: true } });
try {
  const [{ createElement }, { renderToStaticMarkup }] = [require('react'), require('react-dom/server')];
  const load = (file) => server.ssrLoadModule(`/src/presentation/${file}`), draw = (part, props) => renderToStaticMarkup(createElement(part, props));
  const [{ Clouds, Hills, Lawn, SKY, HILLS, LAWN }, { BirdIcon }, { plumes, color }] = [await load('art/Meadow.tsx'), await load('art/Bird.tsx'), await load('theme/theme.ts')];
  const scale = Math.max(WIDTH / 390, HEIGHT / 844), left = (WIDTH - 390 * scale) / 2, at = (y) => HEIGHT / 2 + (y - 422) * scale, size = 140 * scale;
  const put = (top, x, inside, extra = '') => `<div style="position:absolute;top:${top}px;left:${x}px;${extra}">${inside}</div>`;
  const disc = (r, fill, inside = '') => `<div style="width:${2 * r * scale}px;height:${2 * r * scale}px;border-radius:50%;background:${fill};display:flex;align-items:center;justify-content:center">${inside}</div>`;
  const html = `<!doctype html><meta charset="utf-8"><style>*{margin:0}svg{display:block}body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;position:relative;background:${color.sky}}</style>
${put(at(92), left + 235 * scale, disc(58, '#ffb4d1', disc(36, color.yellow)))}
${put(at(SKY.top), left, draw(Clouds, { scale }))}${put(at(HILLS.top), left, draw(Hills, { scale }))}${put(at(LAWN.top), left, draw(Lawn, { scale }))}
${put(at(514) - size * 0.075, (WIDTH - size * 0.56) / 2, `<svg width="${size * 0.56}" height="${size * 0.1}" viewBox="0 0 56 10"><ellipse cx="28" cy="5" rx="28" ry="5" fill="${color.ink}"/></svg>`, 'opacity:.22')}
${put(at(514) - size, (WIDTH - size) / 2, draw(BirdIcon, { plume: plumes.azul, size }))}`;
  const page = path.join(work, 'launch.html');
  writeFileSync(page, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${path.join(work, 'perfil')}`, `--window-size=${WIDTH},${HEIGHT}`, `--force-device-scale-factor=${DENSITY}`, `--screenshot=${OUT}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 40_000 });
} finally {
  await server.close();
  try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {}
}
console.log(OUT);
