import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHomeService } from '../src/application/home/homeService';
import type { AuthEvent } from '../src/application/ports';
import { fail, ok } from '../src/domain/shared/result';
import { createDemoGateways } from '../src/infrastructure/demo/demoGateways';
import { createMemoryStore } from '../src/infrastructure/storage/memoryStore';
import { createAuthGateway } from '../src/infrastructure/supabase/authGateway';
import type { Supabase } from '../src/infrastructure/supabase/client';
import { toFailure } from '../src/infrastructure/supabase/errors';
import { createSavedSession } from '../src/infrastructure/supabase/savedSession';
import { seenText } from '../src/presentation/copy/connection';

const url = 'https://abcdefghijklmnopqrst.supabase.co', publishableKey = `sb_publishable_${'x'.repeat(24)}`, KEY = 'sb-abcdefghijklmnopqrst-auth-token';
const signal = { on: true }, connection = { on: () => signal.on, back: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)), watch: () => () => undefined, restart: () => undefined };

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-28T20:00:00Z') }); signal.on = true; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('lo último visto', () => {
  const setup = async (version = 'v1') => {
    const { practice, nests, money, calendar, goals, notes, market, chores, streak, auth } = createDemoGateways(), store = createMemoryStore(), clock = { now: () => new Date() };
    auth.watch(() => undefined);
    void practice.example();
    const load = async () => { const reply = await market.load(); return reply; }, month = '2026-12-01';
    const make = (named: string) => createHomeService({ nest: nests, money: { load: () => money.load(month, month) }, calendar, goals, notes: { load: () => notes.load('2026-01-01') }, market: { load }, chores, streak: { load: streak.visit }, store, version: named, connection, clock });
    const service = make(version), asked = service.load('demo-example');
    await vi.runAllTimersAsync();
    const home = await asked;
    if (!home.ok) throw new Error(home.code);
    return { service, make, store, home: home.value };
  };

  it('vuelve igualito y solo para la misma persona', async () => {
    const { service, home } = await setup();
    await service.keep('ana', home);
    expect(await service.last('ana')).toEqual({ home, at: Date.now() });
    expect(await service.last('luis')).toBeNull();
    expect(await service.last('ana')).toBeNull();
  });
  it('no sirve en otra versión, dañada ni después de 7 días', async () => {
    const { service, make, store, home } = await setup();
    await service.keep('ana', home);
    expect(await make('v2').last('ana')).toBeNull();
    await store.write('quenido.home', '{"version":"v1","userId":"ana"');
    expect(await service.last('ana')).toBeNull();
    await service.keep('ana', home);
    vi.advanceTimersByTime(7 * 86_400_000);
    expect(await service.last('ana')).toBeNull();
    expect(await store.read('quenido.home')).toBeNull();
  });
  it('al salir se borra, y sin versión no guarda nada', async () => {
    const { service, make, store, home } = await setup();
    await service.keep('ana', home);
    await service.forget();
    expect(await store.read('quenido.home')).toBeNull();
    await make('').keep('ana', home);
    expect(await store.read('quenido.home')).toBeNull();
  });
  it('sin internet no le pregunta nada al servidor', async () => {
    const { service } = await setup();
    signal.on = false;
    expect(await service.load('demo-example')).toEqual(fail('offline'));
  });
});

describe('la sesión sin internet', () => {
  const setup = async (kept = true) => {
    const store = createMemoryStore();
    if (kept) await store.write(KEY, JSON.stringify({ access_token: 'viejo', user: { id: 'ana', email: 'ana@ejemplo.com' } }));
    const saved = createSavedSession({ url, publishableKey }, store, connection), net = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', net);
    return { store, saved, net };
  };
  const renew = `${url}/auth/v1/token?grant_type=refresh_token`, rows = `${url}/rest/v1/members`;

  it('la renovación espera a que vuelva la señal y aguanta un tropiezo', async () => {
    const { saved, net } = await setup();
    signal.on = false;
    net.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const answer = saved.send(renew);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(net).not.toHaveBeenCalled();
    signal.on = true;
    await vi.advanceTimersByTimeAsync(4000);
    expect((await answer).ok).toBe(true);
    expect(net).toHaveBeenCalledTimes(2);
  });
  it('deja de esperar si la persona cerró la sesión', async () => {
    const { saved, net } = await setup();
    signal.on = false;
    net.mockRejectedValue(new TypeError('Failed to fetch'));
    const answer = expect(saved.send(renew)).rejects.toThrow();
    await saved.forget();
    await vi.advanceTimersByTimeAsync(2500);
    await answer;
  });
  it('nunca pregunta como desconocido si hay una sesión guardada', async () => {
    const { saved, net } = await setup(), key = { headers: { Authorization: `Bearer ${publishableKey}` } };
    for (const asked of [saved.send(rows), saved.send(rows, key), saved.send(`${url}/functions/v1/avisos`)]) await expect(asked).rejects.toThrow('Failed to fetch');
    await saved.send(rows, { headers: { Authorization: 'Bearer de-ana' } });
    expect(net).toHaveBeenCalledTimes(1);
    const guest = await setup(false);
    await guest.saved.send(rows, key);
    expect(guest.net).toHaveBeenCalledTimes(1);
  });

  const enter = async (kept: boolean, signOut = async () => ({ error: null as { message: string } | null })) => {
    const { store, saved } = await setup(kept), heard: AuthEvent[] = [];
    let tell: (event: string, session: { user: { id: string; email: string } } | null) => void = () => undefined;
    const auth = { onAuthStateChange: (listener: typeof tell) => { tell = listener; return { data: { subscription: { unsubscribe: () => undefined } } }; }, signOut };
    const gateway = createAuthGateway({ auth } as unknown as Supabase, saved, connection, async () => undefined);
    gateway.watch((event) => heard.push(event));
    return { store, gateway, heard, tell: (...sent: Parameters<typeof tell>) => tell(...sent) };
  };
  const ana = { id: 'ana', email: 'ana@ejemplo.com' };

  it('sin respuesta usa la guardada, y no la confunde con haber salido', async () => {
    const { heard, tell } = await enter(true);
    await vi.advanceTimersByTimeAsync(1400);
    expect(heard).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(heard).toEqual([{ user: ana, recovering: false }]);
    tell('INITIAL_SESSION', null);
    await vi.advanceTimersByTimeAsync(0);
    expect(heard.at(-1)).toEqual({ user: ana, recovering: false });
    tell('SIGNED_OUT', null);
    expect(heard.at(-1)).toEqual({ user: null, recovering: false });
  });
  it('si el servidor contesta a tiempo, manda lo que él diga', async () => {
    const { store, heard, tell } = await enter(true);
    await store.remove(KEY);
    tell('SIGNED_OUT', null); tell('INITIAL_SESSION', null);
    await vi.advanceTimersByTimeAsync(5000);
    expect(heard).toEqual([{ user: null, recovering: false }, { user: null, recovering: false }]);
  });
  it('se puede salir sin internet o con el servidor callado', async () => {
    for (const silent of [false, true]) {
      const { store, gateway, heard } = await enter(true, () => new Promise(() => undefined));
      signal.on = silent;
      const out = gateway.signOut('here');
      await vi.advanceTimersByTimeAsync(4100);
      expect(await out).toMatchObject(ok(undefined));
      expect(await store.read(KEY)).toBeNull();
      expect(heard.at(-1)).toEqual({ user: null, recovering: false });
    }
  });
});

it('entiende cómo dice cada navegador que no hay internet', () => {
  for (const message of ['TypeError: Load failed', 'Failed to fetch', 'NetworkError when attempting to fetch resource.', 'The Internet connection appears to be offline.', 'The network connection was lost.']) expect(toFailure({ message })).toEqual(fail('offline'));
  expect(toFailure({ message: 'permission denied' })).toEqual(fail('unexpected'));
});

it('dice de cuándo es lo que se ve', () => {
  const at = new Date(2026, 11, 28, 15, 40).getTime();
  vi.setSystemTime(at + 60_000);
  expect(seenText(at, false).replaceAll('\u00a0', ' ')).toBe('Sin internet. Esto es lo último que viste, hoy a las 3:40 p. m.');
  vi.setSystemTime(at + 2 * 86_400_000);
  expect(seenText(at, true).replaceAll('\u00a0', ' ')).toContain('No pude actualizar. Esto es lo último que viste, el 28 dic a las 3:40');
});

describe('la app guardada en el celular', () => {
  const setup = (answers: Record<string, string>) => {
    const shelves = new Map<string, Map<string, Response>>(), hear: Record<string, (event: unknown) => void> = {}, asked: string[] = [];
    const caches = { has: async (name: string) => shelves.has(name), keys: async () => [...shelves.keys()], delete: async (name: string) => shelves.delete(name), open: async (name: string) => { const shelf = shelves.get(name) ?? new Map<string, Response>(); shelves.set(name, shelf); return { put: async (file: string, answer: Response) => void shelf.set(file, answer), match: async (file: string) => shelf.get(file)?.clone() }; } };
    const net = async (what: string | { url: string }) => { const path = typeof what === 'string' ? what : new URL(what.url).pathname; asked.push(path); if (!(path in answers)) throw new TypeError('Failed to fetch'); return new Response(path, { headers: { 'content-type': answers[path]! } }); };
    const code = readFileSync('public/sw.js', 'utf8').replace("{ name: '', files: [] }", "{ name: 'quenido-1', files: ['/', '/a.js'] }");
    const self = { location: { origin: 'https://quenido.test' }, skipWaiting: () => undefined, clients: { claim: async () => undefined }, addEventListener: (name: string, listener: (event: unknown) => void) => { hear[name] = listener; } };
    runInNewContext(code, { self, caches, fetch: net, URL, Promise });
    const fire = async (name: string, extra: object = {}) => { const waits: Promise<unknown>[] = []; let reply: Promise<Response> | undefined; hear[name]!({ waitUntil: (work: Promise<unknown>) => waits.push(work), respondWith: (work: Promise<Response>) => { reply = work; }, ...extra }); const got = reply && (await reply.catch(() => null)); await Promise.all(waits); return got; };
    const open = (path: string, more: object = {}) => fire('fetch', { request: { method: 'GET', mode: 'navigate', cache: 'default', url: `https://quenido.test${path}`, ...more } });
    return { shelves, asked, answers, fire, open };
  };
  const good = { '/': 'text/html', '/a.js': 'text/javascript' };

  it('abre sin internet cualquier pantalla y borra las versiones viejas', async () => {
    const { shelves, answers, fire, open } = setup({ ...good });
    shelves.set('quenido-0', new Map());
    await fire('install'); await fire('activate');
    expect([...shelves.keys()]).toEqual(['quenido-1']);
    delete (answers as Record<string, string>)['/']; delete (answers as Record<string, string>)['/a.js'];
    expect(await (await open('/market'))?.text()).toBe('/');
    expect(await (await open('/a.js', { mode: 'no-cors' }))?.text()).toBe('/a.js');
  });
  it('no guarda una versión a medias', async () => {
    for (const answers of [{ '/': 'text/html' }, { ...good, '/a.js': 'text/html' }]) {
      const { shelves, fire } = setup(answers as Record<string, string>);
      await fire('install');
      expect(shelves.size).toBe(0);
    }
  });
  it('no toca los datos ni la búsqueda de versiones nuevas', async () => {
    const { fire, open } = setup({ ...good });
    await fire('install');
    expect(await open('/', { mode: 'cors', cache: 'no-store' })).toBeUndefined();
    expect(await open('/otra.json', { mode: 'cors' })).toBeUndefined();
    expect(await fire('fetch', { request: { method: 'GET', mode: 'cors', url: 'https://abcdefghijklmnopqrst.supabase.co/rest/v1/notes' } })).toBeUndefined();
    expect(await open('/', { method: 'POST' })).toBeUndefined();
  });
});
