export type Device = { endpoint: string; p256dh: string; auth: string };
export type PushKeys = { public: string; private: JsonWebKey };
type Bytes = Uint8Array<ArrayBuffer>;

const CURVE = 'P-256', RECORD = 4096, HALF_DAY = 43_200;
const encode = (text: string): Bytes => new TextEncoder().encode(text) as Bytes;
const join = (...parts: Uint8Array[]): Bytes => { const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };

export const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const toBytes = (text: string): Bytes => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));

export async function makeKeys(): Promise<PushKeys> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: CURVE }, true, ['sign', 'verify']);
  return { public: toText(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), private: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}

async function derive(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

// Cifrado del estándar RFC 8291: solo el celular que recibe el aviso puede leerlo, ni Apple ni Google.
export async function seal(message: string, device: Pick<Device, 'p256dh' | 'auth'>, own?: CryptoKeyPair, salt: Bytes = crypto.getRandomValues(new Uint8Array(16))): Promise<Bytes> {
  const pair = own ?? await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: CURVE }, true, ['deriveBits']);
  const theirs = toBytes(device.p256dh), mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: CURVE }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, pair.privateKey, 256));
  const master = await derive(toBytes(device.auth), shared, join(encode('WebPush: info\0'), theirs, mine), 32);
  const [key, nonce] = await Promise.all([derive(salt, master, encode('Content-Encoding: aes128gcm\0'), 16), derive(salt, master, encode('Content-Encoding: nonce\0'), 12)]);
  const lock = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const closed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, lock, join(encode(message), new Uint8Array([2]))));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, RECORD);
  return join(salt, size, new Uint8Array([mine.length]), mine, closed);
}

export async function signature(endpoint: string, keys: PushKeys, site: string, now: Date): Promise<string> {
  const part = (value: object) => toText(encode(JSON.stringify(value)));
  const claims = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now.getTime() / 1000) + HALF_DAY, sub: site })}`;
  const key = await crypto.subtle.importKey('jwk', keys.private, { name: 'ECDSA', namedCurve: CURVE }, false, ['sign']);
  const signed = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encode(claims)));
  return `vapid t=${claims}.${toText(signed)}, k=${keys.public}`;
}
