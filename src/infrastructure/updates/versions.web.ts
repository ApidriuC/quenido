import type { VersionGateway } from '../../application/ports';

const BUNDLE = /\/_expo\/static\/js\/web\/entry-\w+\.js/, TRIED = 'quenido.version';

const current = () => BUNDLE.exec([...document.scripts].map((script) => script.src).join(' '))?.[0] ?? '';

export const versions: VersionGateway = {
  current,
  // La app queda guardada en el celular para abrir rápido y sin internet.
  save() { if (current() && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined); },
  async newer() {
    const mine = current();
    if (!mine) return null;
    const page = await fetch('/', { cache: 'no-store' }), latest = page.ok ? BUNDLE.exec(await page.text())?.[0] : undefined;
    // Cada versión se intenta abrir una sola vez, para no quedar recargando sin fin si el navegador insiste en la vieja.
    if (!latest || latest === mine || sessionStorage.getItem(TRIED) === latest) return null;
    const code = await fetch(latest, { method: 'HEAD', cache: 'no-store' });
    return code.ok && code.headers.get('content-type')?.includes('javascript') ? latest : null;
  },
  async open(version) {
    sessionStorage.setItem(TRIED, version);
    if ('caches' in window) await Promise.all((await caches.keys()).map((name) => caches.delete(name))).catch(() => undefined);
    location.reload();
  },
};
