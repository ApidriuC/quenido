import { describe, expect, it } from 'vitest';
import { parseServerConfig } from '../src/infrastructure/config/env';
import { createChunkedStore } from '../src/infrastructure/storage/chunkedStore';
import { createMemoryStore } from '../src/infrastructure/storage/memoryStore';
import { toFailure } from '../src/infrastructure/supabase/errors';

const url = 'https://abcdefghijklmnopqrst.supabase.co', key = `sb_publishable_${'x'.repeat(24)}`;

describe('datos del servidor', () => {
  it('solo acepta la dirección segura y la llave pública', () => {
    expect(parseServerConfig(url, key)).toEqual({ url, publishableKey: key });
    for (const bad of [undefined, 'http://abcdefghijklmnopqrst.supabase.co', 'https://otro-sitio.com', `${url}.malo.com`]) expect(() => parseServerConfig(bad, key)).toThrow();
    for (const bad of [undefined, `sb_secret_${'x'.repeat(24)}`, 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.x']) expect(() => parseServerConfig(url, bad)).toThrow();
  });
});

describe('sesión en el llavero', () => {
  it('parte los valores largos, conserva tildes y no deja restos', async () => {
    const vault = createMemoryStore(), sizes: number[] = [], keys = new Set<string>();
    const store = createChunkedStore({
      read: vault.read,
      write: (name, value) => { sizes.push(value.length); keys.add(name); return vault.write(name, value); },
      remove: (name) => { keys.delete(name); return vault.remove(name); },
    });
    const long = 'ñandú 🐣 '.repeat(900);
    await store.write('sesion', long);
    expect(await store.read('sesion')).toBe(long);
    expect(Math.max(...sizes)).toBeLessThan(2048);
    await store.write('sesion', 'corta');
    expect([await store.read('sesion'), [...keys].sort()]).toEqual(['corta', ['sesion.0', 'sesion.size']]);
    await store.remove('sesion');
    expect([await store.read('sesion'), keys.size]).toEqual([null, 0]);
  });
  it('leer mientras se guarda espera su turno', async () => {
    const vault = createMemoryStore(), slow = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 1));
    const store = createChunkedStore({ read: async (k) => slow(await vault.read(k)), write: async (k, v) => slow(await vault.write(k, v)), remove: async (k) => slow(await vault.remove(k)) });
    await store.write('sesion', 'vieja');
    const saving = store.write('sesion', 'x'.repeat(5000)), reading = store.read('sesion');
    expect([(await reading)?.length, await saving]).toEqual([5000, undefined]);
  });
  it('una sesión a medio guardar se descarta', async () => {
    const vault = createMemoryStore(), store = createChunkedStore(vault);
    await store.write('sesion', 'x'.repeat(5000));
    await vault.remove('sesion.1');
    expect(await store.read('sesion')).toBeNull();
  });
});

it('nunca muestra al usuario los detalles internos de un error', () => {
  expect(toFailure({ code: '42501', message: 'permission denied for table members' })).toEqual({ ok: false, code: 'unexpected' });
  expect(toFailure({ code: 'P0001', message: 'nest_full' })).toEqual({ ok: false, code: 'nest_full' });
  expect(toFailure({ status: 429, message: 'x' })).toEqual({ ok: false, code: 'too_many_attempts' });
  expect(toFailure(new TypeError('Network request failed'))).toEqual({ ok: false, code: 'offline' });
});
