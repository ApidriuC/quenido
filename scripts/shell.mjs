import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const EMPTY = "const SHELL = { name: '', files: [] };";

// Le dice al celular qué archivos guardar para abrir la app sin internet.
export function stampShell(out) {
  const names = readdirSync(out, { recursive: true }).map((name) => `/${name.replaceAll('\\', '/')}`);
  const entry = names.filter((name) => /^\/_expo\/static\/js\/web\/entry-\w+\.js$/.test(name)), files = ['/', ...entry, ...names.filter((name) => name.endsWith('.ttf') || /^\/(launch\.png|icon\.png|favicon\.ico|manifest\.json)$/.test(name))];
  const worker = path.join(out, 'sw.js'), code = readFileSync(worker, 'utf8');
  if (entry.length !== 1 || !code.includes(EMPTY)) throw new Error('No se pudo preparar la app para abrir sin internet: cambió la forma de los archivos.');
  writeFileSync(worker, code.replace(EMPTY, `const SHELL = ${JSON.stringify({ name: `quenido-${/entry-(\w+)/.exec(entry[0])[1]}`, files })};`));
}
