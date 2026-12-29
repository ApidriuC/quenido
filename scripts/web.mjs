import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampShell } from './shell.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(APP, 'dist');
process.loadEnvFile(path.join(APP, '.env.local'));
const server = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').origin, siteKey = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '', shield = 'https://challenges.cloudflare.com';
const demanded = readFileSync(path.join(APP, 'supabase/config.jsonc'), 'utf8').includes('"captcha"');
if (siteKey ? !/^0x[\w-]{20,24}$/.test(siteKey) : demanded) throw new Error('Revisa EXPO_PUBLIC_TURNSTILE_SITE_KEY en .env.local: va la clave del sitio, no la secreta. Sin ella nadie podría entrar.');

const missing = ['NAME', 'CITY', 'EMAIL', 'PHONE', 'ADDRESS'].map((name) => `EXPO_PUBLIC_OWNER_${name}`).filter((name) => !process.env[name]?.trim());
if (missing.some((name) => /NAME|CITY|EMAIL/.test(name))) throw new Error(`La política de privacidad debe decir quién responde. Completa en .env.local: ${missing.join(', ')}.`);
if (missing.length) console.warn(`Ojo: la política sale sin ${missing.join(' ni ')}, y la norma los pide.`);

rmSync(OUT, { recursive: true, force: true });
execSync('npx --no-install expo export --platform web --output-dir dist', { cwd: APP, stdio: 'inherit' });
rmSync(path.join(OUT, 'metadata.json'), { force: true });
for (const name of ['icon.png', 'launch.png']) copyFileSync(path.join(APP, 'assets', name), path.join(OUT, name));

const filesOf = (folder) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((file) => file.isFile()).map((file) => path.join(file.parentPath, file.name));

// Cloudflare no sube las carpetas que se llaman node_modules, y ahí quedan las letras.
cpSync(path.join(OUT, 'assets/node_modules'), path.join(OUT, 'assets/lib'), { recursive: true });
rmSync(path.join(OUT, 'assets/node_modules'), { recursive: true, maxRetries: 5, retryDelay: 200 });
for (const file of filesOf(path.join(OUT, '_expo'))) writeFileSync(file, readFileSync(file, 'utf8').replaceAll('/assets/node_modules/', '/assets/lib/'));

// La página solo puede correr su propio código y el control contra robots, y hablar con el servidor de Quenido.
const policy = {
  'default-src': "'none'", 'script-src': `'self' ${shield}`, 'frame-src': shield, 'style-src': "'self' 'unsafe-inline'", 'font-src': "'self'", 'img-src': "'self' data:", 'manifest-src': "'self'", 'worker-src': "'self'",
  'connect-src': `'self' ${server}`, 'base-uri': "'none'", 'form-action': "'none'", 'frame-ancestors': "'none'", 'upgrade-insecure-requests': '',
};
const headers = {
  'Content-Security-Policy': Object.entries(policy).map((pair) => pair.join(' ').trim()).join('; '),
  'Strict-Transport-Security': 'max-age=31536000', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};
const block = (route, lines) => [route, ...lines.map((line) => `  ${line}`)].join('\n');
const forever = ['! Cache-Control', 'Cache-Control: public, max-age=31536000, immutable'];
// Recién publicada una versión, el sitio puede contestar con la portada en vez del código. Al revisar siempre, ese error no se queda guardado.
const checked = ['! Cache-Control', 'Cache-Control: no-cache'];
writeFileSync(path.join(OUT, '_headers'), `${[
  block('/*', ['! Access-Control-Allow-Origin', ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`)]), block('/_expo/static/*', checked), block('/assets/*', forever),
].join('\n\n')}\n`);

stampShell(OUT);
const files = filesOf(OUT);
const leaks = files.filter((file) => /\.(js|html|json|map)$/.test(file) && /sb_secret_\w{8}|service_role|xsmtpsib-\w{8}|0x4AAAA[\w-]{27,}|482719/.test(readFileSync(file, 'utf8')));
const connected = files.some((file) => file.endsWith('.js') && readFileSync(file, 'utf8').includes(server));
if (!connected || leaks.length || files.some((file) => /\.map$|\.env/.test(file))) { rmSync(OUT, { recursive: true }); throw new Error(`La versión web no se puede publicar y se borró: ${connected ? 'lleva algo que debe quedar por fuera' : 'no quedó conectada al servidor'}.`); }
console.log(`Lista en dist: ${files.length} archivos.`);
