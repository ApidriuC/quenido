import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { errorText } from '../src/presentation/copy/errors';
import type { Supabase } from '../src/infrastructure/supabase/client';

const KEY = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
type Listener = (event: { data: unknown }) => void;

async function setup({ search = '', granted = true, push = true, sent = 1 } = {}) {
  vi.resetModules();
  const log: string[] = [], listeners = new Set<Listener>(), state = { permission: granted ? 'granted' : 'default', key: KEY, broken: false }, bytes = (text: string) => new Uint8Array(Buffer.from(text, 'base64url')).buffer;
  type Subscription = { endpoint: string; options: { applicationServerKey: ArrayBuffer }; getKey: (name: string) => ArrayBuffer; unsubscribe: () => Promise<boolean> };
  let current: Subscription | null = null;
  const pushManager = {
    getSubscription: async () => current,
    subscribe: async ({ applicationServerKey }: { applicationServerKey: Uint8Array<ArrayBuffer> }) => {
      log.push('suscribir');
      return (current = { endpoint: 'https://web.push.apple.com/a', options: { applicationServerKey: applicationServerKey.buffer }, getKey: (name) => bytes(name), unsubscribe: async () => { log.push('desconectar'); current = null; return true; } });
    },
  };
  const worker = { pushManager, getNotifications: async () => [{ close: () => log.push('cerrar') }] };
  const serviceWorker = { register: async (path: string) => { log.push(path); return worker; }, ready: Promise.resolve(worker), getRegistration: async () => worker, addEventListener: (_: string, hear: Listener) => listeners.add(hear), removeEventListener: (_: string, hear: Listener) => listeners.delete(hear) };
  const Notification = { get permission() { return state.permission; }, requestPermission: async () => { log.push('preguntar'); state.permission = 'granted'; } };
  vi.stubGlobal('__DEV__', false); vi.stubGlobal('location', { search }); vi.stubGlobal('Notification', Notification);
  vi.stubGlobal('navigator', push ? { serviceWorker } : {}); vi.stubGlobal('window', push ? { PushManager: 1, Notification } : {});
  const db = {
    functions: { invoke: async (_: string, { body }: { body: { do: string } }) => { log.push(body.do); return state.broken ? { data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' } } : { data: body.do === 'key' ? { key: state.key } : { sent }, error: null }; } },
    rpc: async (name: string, args: unknown) => { log.push(name); saved.push(args); return { error: null }; },
  }, saved: unknown[] = [];
  const { createPhoneAlerts } = await import('../src/infrastructure/alerts/phoneAlerts.web');
  return { alerts: createPhoneAlerts(db as unknown as Supabase), log, state, saved, hear: (data: unknown) => listeners.forEach((listener) => listener({ data })), listeners };
}
const alert = { at: new Date('2027-01-01T13:00:00Z'), title: 'Luz vence hoy', body: 'x', group: 'bills' as const };

beforeEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('pregunta el permiso apenas se toca el botón y luego conecta el celular', async () => {
  const { alerts, log, saved } = await setup({ granted: false });
  expect(await alerts.permission()).toBe('unasked');
  const asking = alerts.ask();
  expect(log).toEqual(['preguntar']);
  expect(await asking).toBe('granted');
  expect(await alerts.test()).toEqual({ ok: true, value: undefined });
  expect(log).toEqual(['preguntar', '/sw.js', 'key', 'suscribir', 'save_device', 'hello']);
  expect(saved[0]).toMatchObject({ p_endpoint: 'https://web.push.apple.com/a' });
  expect(saved[0]).toHaveProperty('p_notes', undefined);
  expect(JSON.stringify(saved[0])).not.toMatch(/[+/]"|=/);
});

it('guarda los avisos con su hora y no pide otra conexión si ya la tiene', async () => {
  const { alerts, log, saved } = await setup();
  await alerts.replace([alert], { notes: true, chores: false, streak: true }); await alerts.replace([], { notes: false, chores: true, streak: false });
  expect(log).toEqual(['/sw.js', 'key', 'suscribir', 'save_device', 'save_alerts', '/sw.js', 'save_device', 'save_alerts']);
  expect([saved[0], saved[2]]).toMatchObject([{ p_notes: true, p_chores: false, p_streak: true }, { p_notes: false, p_chores: true, p_streak: false }]);
  expect(saved[1]).toEqual({ p_alerts: [{ at: '2027-01-01T13:00:00.000Z', kind: 'bills', title: 'Luz vence hoy', body: 'x' }] });
});

it('si cambia la llave del servidor, se vuelve a conectar', async () => {
  const { alerts, log, state } = await setup();
  vi.useFakeTimers();
  await alerts.test(); state.key = `BA${KEY.slice(2)}`; log.length = 0;
  for (let i = 0; i < 2; i++) { vi.advanceTimersByTime(60_000); await alerts.test(); }
  expect(log.filter((step) => ['suscribir', 'desconectar'].includes(step))).toEqual(['desconectar', 'suscribir']);
});

it('explica por qué no llegó el de prueba', async () => {
  const slow = await setup({ sent: 0 }), offline = await setup();
  expect(await slow.alerts.test()).toMatchObject({ code: 'alert_unsent' });
  offline.state.broken = true;
  expect(await offline.alerts.test()).toMatchObject({ code: 'offline' });
});

it('si se toca muy seguido, dice cuánto falta y no molesta al servidor', async () => {
  const { alerts, log } = await setup();
  vi.useFakeTimers();
  await alerts.test(); log.length = 0; vi.advanceTimersByTime(17_000);
  const soon = await alerts.test();
  expect(soon.ok ? '' : errorText(soon)).toBe('Sale máximo uno por minuto. Espera 43 segundos.');
  expect(log).toEqual([]);
  vi.advanceTimersByTime(43_000);
  expect(await alerts.test()).toMatchObject({ ok: true });
});

it('al salir desconecta el celular y borra lo que ya se ve', async () => {
  const { alerts, log } = await setup();
  await alerts.replace([alert], { notes: true, chores: false, streak: true }); log.length = 0; await alerts.wipe();
  expect(log).toEqual(['cerrar', 'desconectar']);
});

it('sin la app instalada no se rompe', async () => {
  const { alerts } = await setup({ push: false });
  expect(await alerts.permission()).toBe('missing');
  await alerts.wipe(); alerts.watch(() => undefined)();
});

it('abre solo secciones conocidas, con la app cerrada o abierta', async () => {
  const bad = await setup({ search: '?aviso=/new-password' }), opened: string[] = [];
  bad.alerts.watch((group) => opened.push(`malo ${group}`))();
  const { alerts, hear, listeners } = await setup({ search: '?aviso=notes' }), stop = alerts.watch((group) => opened.push(group));
  for (const data of [{ aviso: 'bills' }, { aviso: 'https://malo.com' }, null, 'bills', { otro: 1 }]) hear(data);
  expect(opened).toEqual(['notes', 'bills']);
  stop();
  expect(listeners.size).toBe(0);
});

describe('quien recibe los avisos con la app cerrada', () => {
  const SITE = 'https://quenido.pages.dev';
  function receiver(pages: { postMessage: (data: unknown) => void; focus: () => void }[] = []) {
    const on: Record<string, (event: object) => void> = {}, shown: unknown[][] = [], went: string[] = [];
    const self = {
      location: { origin: SITE }, addEventListener: (name: string, run: (event: object) => void) => { on[name] = run; }, skipWaiting: () => undefined,
      registration: { showNotification: async (...args: unknown[]) => { shown.push(args); } }, clients: { claim: async () => undefined, matchAll: async () => pages, openWindow: async (url: string) => { went.push(url); } },
    };
    runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, URL });
    const fire = async (name: string, event: object) => { const waits: Promise<unknown>[] = []; on[name]!({ ...event, waitUntil: (work: Promise<unknown>) => waits.push(work) }); await Promise.all(waits); };
    return { shown, went, push: (json: () => unknown) => fire('push', { data: { json } }), tap: (open?: string) => fire('notificationclick', { notification: { close: () => undefined, data: { open } } }) };
  }

  it('muestra el aviso, y nunca se queda callado aunque llegue dañado', async () => {
    const { shown, push } = receiver();
    await push(() => ({ web_push: 8030, notification: { title: 'Luz vence hoy', body: 'Míralo en Dinero.', navigate: `${SITE}/?aviso=bills` } }));
    await push(() => { throw new Error('dañado'); }); await push(() => ({}));
    expect(shown.map(([title]) => title)).toEqual(['Luz vence hoy', 'Quenido', 'Quenido']);
    expect(shown[0]![1]).toMatchObject({ body: 'Míralo en Dinero.', data: { open: `${SITE}/?aviso=bills` } });
  });

  it('al tocarlo abre Quenido, nunca otro sitio', async () => {
    const closed = receiver();
    for (const link of [`${SITE}/?aviso=bills`, 'https://malo.com/?aviso=bills', undefined]) await closed.tap(link);
    expect(closed.went).toEqual([`${SITE}/?aviso=bills`, `${SITE}/`, `${SITE}/`]);
    const told: unknown[] = [], open = receiver([{ postMessage: (data) => told.push({ ...(data as object) }), focus: () => told.push('al frente') }]);
    await open.tap(`${SITE}/?aviso=goals`);
    expect([told, open.went]).toEqual([[{ aviso: 'goals' }, 'al frente'], []]);
  });
});
