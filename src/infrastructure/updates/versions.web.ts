import type { VersionGateway } from '../../application/ports';

const BUNDLE = /\/_expo\/static\/js\/web\/entry-\w+\.js/, TRIED = 'quenido.version';

export const versions: VersionGateway = {
  async newer() {
    const mine = BUNDLE.exec([...document.scripts].map((script) => script.src).join(' '))?.[0];
    if (!mine) return null;
    const page = await fetch('/', { cache: 'no-store' }), latest = page.ok ? BUNDLE.exec(await page.text())?.[0] : undefined;
    // Cada versión se intenta abrir una sola vez, para no quedar recargando sin fin si el navegador insiste en la vieja.
    if (!latest || latest === mine || sessionStorage.getItem(TRIED) === latest) return null;
    const code = await fetch(latest, { method: 'HEAD', cache: 'no-store' });
    return code.ok && code.headers.get('content-type')?.includes('javascript') ? latest : null;
  },
  open(version) { sessionStorage.setItem(TRIED, version); location.reload(); },
};
