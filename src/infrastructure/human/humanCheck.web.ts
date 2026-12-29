import type { Look, Prove } from './humanCheck';

type Turnstile = { render: (box: HTMLElement, options: Record<string, unknown>) => string | undefined; remove: (id: string) => void };

const SOURCE = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', LOAD_WAIT = 10_000, QUIET_WAITS = [15_000, 15_000], ANSWER_WAIT = 120_000;
let loading: Promise<Turnstile | null> | null = null;

const load = () => (loading ??= new Promise((resolve) => {
  const script = document.createElement('script');
  const settle = (found: Turnstile | null) => {
    clearTimeout(timer);
    if (!found) { script.remove(); loading = null; }
    resolve(found);
  };
  const timer = setTimeout(() => settle(null), LOAD_WAIT);
  script.src = SOURCE; script.async = true;
  script.onload = () => settle((globalThis as { turnstile?: Turnstile }).turnstile ?? null);
  script.onerror = () => settle(null);
  document.head.append(script);
}));

const make = (tag: string, css: string, text = '') => Object.assign(document.createElement(tag), { textContent: text, style: css });

const HIDDEN = { opacity: 0 }, LOW = { transform: 'translateY(22px) scale(.96)' };
function move(node: HTMLElement, frames: Keyframe[], duration: number) {
  if (typeof node.animate !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  return node.animate(frames, { duration, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
}

function paint({ title, note, cancel, ink, paper, tint, heading, body }: Look, onCancel: () => void) {
  const veil = make('div', 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:10px;pointer-events:none');
  const card = make('div', 'width:100%;max-width:340px;box-sizing:border-box;padding:24px 0;border-radius:28px;outline:none;text-align:center');
  const name = make('h2', `margin:0 20px 6px;font:24px ${heading},sans-serif;color:${ink}`, title), help = make('p', `margin:0 20px 18px;font:17px/1.35 ${body},sans-serif;color:${ink}`, note);
  const box = make('div', 'width:300px;margin:0 auto'), leave = make('button', `margin-top:14px;min-height:48px;padding:0 24px;border:0;border-radius:24px;background:${tint};font:17px ${heading},sans-serif;color:${ink};cursor:pointer`, cancel);
  const words = [name, help, leave], before = document.activeElement as HTMLElement | null, root = document.getElementById('root');
  const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
  let shown = false;
  for (const word of words) word.hidden = true;
  leave.onclick = onCancel;
  card.append(name, help, box, leave); veil.append(card); document.body.append(veil);
  return {
    box,
    show() {
      for (const word of words) word.hidden = false;
      veil.style.pointerEvents = 'auto'; veil.style.background = 'rgba(69,16,49,.55)'; card.style.background = paper;
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', title); card.tabIndex = -1;
      root?.setAttribute('inert', ''); shown = true;
      move(veil, [HIDDEN, { opacity: 1 }], 260); move(card, [LOW, { transform: 'none' }], 380);
      document.addEventListener('keydown', onKey); card.focus();
    },
    close() {
      document.removeEventListener('keydown', onKey); root?.removeAttribute('inert'); veil.style.pointerEvents = 'none';
      const leaving = shown ? move(veil, [{ opacity: 1 }, HIDDEN], 200) : null;
      if (leaving) leaving.onfinish = () => veil.remove(); else veil.remove();
      before?.focus?.({ preventScroll: true });
    },
  };
}

const ask = (turnstile: Turnstile, siteKey: string, action: string, look: Look, wait: number) => new Promise<{ token?: string; silent?: boolean }>((resolve) => {
  let id: string | undefined, open = true;
  const finish = (answer: { token?: string; silent?: boolean }) => {
    if (!open) return;
    open = false; clearTimeout(timer);
    if (id) turnstile.remove(id);
    panel.close(); resolve(answer);
  };
  const stop = () => { finish({}); return true; }, panel = paint(look, stop);
  let timer = setTimeout(() => finish({ silent: true }), wait);
  try {
    id = turnstile.render(panel.box, {
      sitekey: siteKey, action, language: 'es', theme: 'light', size: 'flexible', appearance: 'interaction-only', retry: 'never', 'response-field': false,
      callback: (token: string) => finish({ token }), 'error-callback': stop, 'unsupported-callback': stop,
      'before-interactive-callback': () => { if (!open) return; clearTimeout(timer); timer = setTimeout(stop, ANSWER_WAIT); panel.show(); },
    });
  } catch { stop(); }
});

// Sin prueba la solicitud sale igual: quien exige y revisa es el servidor.
export function createHumanCheck(siteKey: string | null, look: Look): Prove {
  if (!siteKey) return async () => undefined;
  return async (action) => {
    const turnstile = await load();
    if (!turnstile) return undefined;
    for (const wait of QUIET_WAITS) {
      const { token, silent } = await ask(turnstile, siteKey, action, look, wait);
      if (!silent) return token;
    }
    return undefined;
  };
}
