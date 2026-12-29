import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseSiteKey } from '../src/infrastructure/config/env';
import { createAuthGateway } from '../src/infrastructure/supabase/authGateway';
import type { Supabase } from '../src/infrastructure/supabase/client';
import type { SavedSession } from '../src/infrastructure/supabase/savedSession';
import { connection } from '../src/infrastructure/connection/connection';
import { errorText } from '../src/presentation/copy/errors';

const KEY = `0x4${'A'.repeat(21)}`, LOOK = { title: 'Un momentico', note: 'x', cancel: 'Ahora no', ink: '#000', paper: '#fff', tint: '#eee', heading: 'a', body: 'b' };
type Options = Record<string, (value?: string) => unknown> & { sitekey: string; action: string };

function page({ blocked = false, broken = false } = {}) {
  const scripts: string[] = [], removed: string[] = [], asked: Options[] = [], state = { blocked, broken };
  const element = (tag: string) => {
    const kids: unknown[] = [], own: Record<string, unknown> = { tag, kids, attributes: {} as Record<string, string>, gone: false };
    let css: Record<string, unknown> = {};
    Object.defineProperty(own, 'style', { get: () => css, set: (text: string) => { css = { text }; }, enumerable: true });
    return Object.assign(own, {
      append: (...items: unknown[]) => { kids.push(...items); }, remove: () => { own.gone = true; }, focus: () => undefined,
      setAttribute: (name: string, value: string) => { (own.attributes as Record<string, string>)[name] = value; }, removeAttribute: (name: string) => { delete (own.attributes as Record<string, string>)[name]; },
    });
  };
  const root = element('div'), body = element('body'), listeners = new Map<string, (event: { key: string }) => void>();
  const head = { append: (script: { src: string; onload: () => void; onerror: () => void }) => { scripts.push(script.src); setTimeout(() => (state.blocked ? script.onerror() : script.onload())); } };
  vi.stubGlobal('document', { createElement: element, getElementById: () => root, head, body, activeElement: null, addEventListener: (name: string, hear: never) => listeners.set(name, hear), removeEventListener: (name: string) => listeners.delete(name) });
  vi.stubGlobal('turnstile', { render: (_: unknown, options: Options) => { if (state.broken) throw new Error('clave rara'); asked.push(options); return `w${asked.length}`; }, remove: (id: string) => removed.push(id) });
  const veil = () => (body.kids as unknown[]).at(-1) as ReturnType<typeof element> & { kids: ReturnType<typeof element>[]; style: Record<string, string> };
  return { scripts, removed, asked, state, root, veil, listeners };
}
const check = async (key: string | null = KEY) => (await import('../src/infrastructure/human/humanCheck.web')).createHumanCheck(key, LOOK);
const tick = () => vi.advanceTimersByTimeAsync(1);

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('la prueba de que es una persona', () => {
  it('sin clave no carga nada de afuera', async () => {
    const { scripts } = page();
    expect(await (await check(null))('sign_in')).toBeUndefined();
    expect(scripts).toEqual([]);
  });
  it('pide una prueba nueva cada vez y no deja nada en la pantalla', async () => {
    const { scripts, asked, removed, veil } = page(), prove = await check();
    for (const token of ['uno', 'dos']) {
      const waiting = prove('sign_up');
      await tick();
      expect(veil().style).toMatchObject({ text: expect.stringContaining('pointer-events:none') });
      asked.at(-1)!.callback!(token);
      expect(await waiting).toBe(token);
      expect(veil().gone).toBe(true);
    }
    expect([scripts.length, removed]).toEqual([1, ['w1', 'w2']]);
    expect(asked[0]).toMatchObject({ sitekey: KEY, action: 'sign_up', appearance: 'interaction-only' });
  });
  it('solo aparece si hay que tocar algo, y se puede cerrar con Escape', async () => {
    const { asked, veil, root, listeners } = page(), waiting = (await check())('sign_in');
    await tick();
    const [card] = veil().kids, words = () => (card!.kids as { hidden?: boolean }[]).map((kid) => Boolean(kid.hidden));
    expect(words()).toEqual([true, true, false, true]);
    asked[0]!['before-interactive-callback']!();
    expect([words(), root.attributes, card!.attributes]).toEqual([[false, false, false, false], { inert: '' }, { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Un momentico' }]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(veil().gone).toBe(false);
    listeners.get('keydown')!({ key: 'Escape' });
    expect([await waiting, veil().gone, root.attributes, listeners.size]).toEqual([undefined, true, {}, 0]);
  });
  it('si algo falla sigue sin prueba, sin quedarse cargando, y la próxima vez vuelve a intentar', async () => {
    const { asked, state, scripts, veil } = page({ blocked: true }), prove = await check();
    const blocked = prove('reset'); await tick(); await tick();
    expect(await blocked).toBeUndefined();
    state.blocked = false;
    const failed = prove('reset'); await tick();
    expect(asked[0]!['error-callback']!('110200')).toBe(true);
    expect([await failed, scripts.length]).toEqual([undefined, 2]);
    const silent = prove('reset'), before = asked.length; await vi.advanceTimersByTimeAsync(30_100);
    expect([await silent, veil().gone, asked.length - before]).toEqual([undefined, true, 2]);
    const late = prove('reset'); await vi.advanceTimersByTimeAsync(15_100);
    asked.at(-1)!.callback!('tarde');
    expect(await late).toBe('tarde');
    state.broken = true;
    expect(await prove('reset')).toBeUndefined();
    expect(veil().gone).toBe(true);
  });
});

describe('las puertas que mandan correos', () => {
  const calls: [string, unknown][] = [], reply = { error: null as { code: string } | null };
  const answer = (name: string) => async (...sent: unknown[]) => { calls.push([name, sent]); return reply; };
  const auth = Object.fromEntries(['signUp', 'resend', 'signInWithPassword', 'resetPasswordForEmail', 'verifyOtp', 'updateUser'].map((name) => [name, answer(name)]));
  let count = 0;
  const gateway = createAuthGateway({ auth } as unknown as Supabase, {} as SavedSession, connection, async (action) => `${action}-${++count}`);

  it('cada una lleva su propia prueba', async () => {
    await gateway.signUp({ email: 'a@b.co', password: 'x', fullName: 'Ana' }); await gateway.resendSignUp('a@b.co'); await gateway.signIn('a@b.co', 'x'); await gateway.requestReset('a@b.co');
    expect(calls.map(([name]) => name)).toEqual(['signUp', 'resend', 'signInWithPassword', 'resetPasswordForEmail']);
    expect(calls.map(([, sent]) => /"captchaToken":"([^"]+)"/.exec(JSON.stringify(sent))?.[1])).toEqual(['sign_up-1', 'resend-2', 'sign_in-3', 'reset-4']);
    await gateway.confirmSignUp('a@b.co', '123456'); await gateway.changePassword('y');
    expect(count).toBe(4);
  });
  it('si el servidor la rechaza, lo dice con palabras claras', async () => {
    reply.error = { code: 'captcha_failed' };
    const failed = await gateway.signIn('a@b.co', 'x');
    expect(failed).toEqual({ ok: false, code: 'human_unproven' });
    expect(!failed.ok && errorText(failed)).toMatch(/eres una persona/);
  });
});

it('no acepta la clave secreta en lugar de la del sitio', () => {
  expect([parseSiteKey(undefined), parseSiteKey(''), parseSiteKey(KEY), parseSiteKey('1x00000000000000000000AA')]).toEqual([null, null, KEY, '1x00000000000000000000AA']);
  for (const bad of [`0x4${'A'.repeat(32)}`, 'sb_secret_x', '0x4']) expect(() => parseSiteKey(bad)).toThrow();
});
