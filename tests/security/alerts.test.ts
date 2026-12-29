import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createHandler, type Tools } from '../../supabase/functions/avisos/handler';
import { makeKeys, seal, signature, toBytes, toText, type Device } from '../../supabase/functions/avisos/push';
import { openDatabase, type Database } from './database';

const SITE = 'https://quenido.pages.dev', APPLE = 'https://web.push.apple.com/';
const P256DH = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', AUTH = 'BTBZMqHH6r4Tts7J_aSIgg';

let base: Database, ana: { id: string }, beto: { id: string };
const save = (who: { id: string } | null, endpoint: string, p256dh = P256DH, auth = AUTH) => base.as(who, 'select save_device($1, $2, $3)', [endpoint, p256dh, auth]);
const plan = (who: { id: string } | null, alerts: object[]) => base.as(who, 'select save_alerts($1::jsonb)', [JSON.stringify(alerts)]);
const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const luz = (over: object = {}) => ({ at: soon(5), kind: 'bills', title: 'Luz vence hoy', body: 'Míralo en Dinero.', ...over });
const rows = async <T>(sql: string, params: unknown[] = []) => (await base.db.query<T>(sql, params)).rows;
const arrive = () => base.db.exec(`update private.alerts set at = now() - interval '1 minute'`);
const as = (token: string) => ({ Authorization: `Bearer ${token}`, Origin: SITE });
const sender = async () => (await rows<{ sender: string }>('select sender from private.push_setup'))[0]!.sender;

const DB_CALLS: Record<string, string> = {
  push_setup: 'select * from push_setup(p_public => $1, p_private => $2::jsonb, p_url => $3)', take_greeting: 'select * from take_greeting($1, $2)',
  take_alerts: 'select * from take_alerts($1)', finish_alerts: 'select finish_alerts($1::uuid[], $2::text[])',
};
function server(answer: (url: string) => number = () => 201) {
  const posted: { url: string; init: RequestInit }[] = [];
  const tools: Tools = {
    site: SITE, url: 'https://servidor/avisos', origins: [SITE], now: () => new Date(),
    userOf: async (token) => ({ 'de-ana': ana.id, 'de-beto': beto.id })[token] ?? null,
    async call<T>(name: string, args: object) {
      const values = name === 'push_setup' && !Object.keys(args).length ? [null, null, null] : Object.values(args);
      return base.db.transaction(async (tx) => {
        await tx.query(`select set_config('role', 'service_role', true)`);
        return (await tx.query(DB_CALLS[name]!, values.map((value) => (name === 'push_setup' && value && typeof value === 'object' ? JSON.stringify(value) : value)))).rows as T;
      });
    },
    post: async (url, init) => { posted.push({ url, init }); const status = answer(url); if (!status) throw new Error('caído'); return new Response(null, { status }); },
  };
  const handle = createHandler(tools);
  const ask = (body: unknown, headers: Record<string, string> = {}) => handle(new Request('https://servidor/avisos', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { posted, ask, handle };
}

async function phone(name: string) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), secret = crypto.getRandomValues(new Uint8Array(16));
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), device: Device = { endpoint: `${APPLE}${name}`, p256dh: toText(mine), auth: toText(secret) };
  const bits = async (salt: Uint8Array, key: Uint8Array, info: Uint8Array, size: number) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: Buffer.from(salt), info: Buffer.from(info) }, await crypto.subtle.importKey('raw', Buffer.from(key), 'HKDF', false, ['deriveBits']), size * 8));
  const open = async (body: Uint8Array) => {
    const salt = body.slice(0, 16), theirs = body.slice(21, 86), theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, pair.privateKey, 256));
    const master = await bits(secret, shared, Buffer.concat([Buffer.from('WebPush: info\0'), mine, theirs]), 32);
    const key = await crypto.subtle.importKey('raw', Buffer.from(await bits(salt, master, Buffer.from('Content-Encoding: aes128gcm\0'), 16)), 'AES-GCM', false, ['decrypt']);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(await bits(salt, master, Buffer.from('Content-Encoding: nonce\0'), 12)) }, key, body.slice(86)));
    return JSON.parse(new TextDecoder().decode(plain.slice(0, -1))) as { web_push: number; notification: { title: string; body: string; navigate: string } };
  };
  return { device, open };
}

beforeAll(async () => {
  base = await openDatabase();
  await base.db.exec(`create schema net; create table net.asked (url text, headers jsonb);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ insert into net.asked values (url, headers); select 1::bigint $$;`);
});
beforeEach(async () => {
  await base.db.exec('delete from auth.users; delete from public.nests; delete from private.push_setup; delete from net.asked');
  ana = await base.signUp('Ana'); beto = await base.signUp('Beto');
});

describe('cifrado de los avisos', () => {
  it('da lo mismo que el ejemplo oficial del estándar', async () => {
    const pub = toBytes('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), jwk = { kty: 'EC', crv: 'P-256', x: toText(pub.slice(1, 33)), y: toText(pub.slice(33)) };
    const own = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']),
    };
    const closed = await seal('When I grow up, I want to be a watermelon', { p256dh: P256DH, auth: AUTH }, own, toBytes('DGv6ra1nlYgDCS1FRnbzlw'));
    expect(toText(closed)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  });

  it('firma con la llave propia, para un solo destino y por medio día', async () => {
    const keys = await makeKeys(), now = new Date(), [, token = '', k] = /^vapid t=(.+), k=(.+)$/.exec(await signature(`${APPLE}x`, keys, SITE, now)) ?? [];
    const [head = '', claims = '', sign = ''] = token.split('.'), pub = await crypto.subtle.importKey('raw', toBytes(k!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    expect(k).toBe(keys.public);
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, toBytes(sign), Buffer.from(`${head}.${claims}`))).toBe(true);
    expect(JSON.parse(new TextDecoder().decode(toBytes(claims)))).toEqual({ aud: 'https://web.push.apple.com', exp: Math.floor(now.getTime() / 1000) + 43_200, sub: SITE });
  });
});

describe('quién puede tocar los avisos', () => {
  it('nadie lee las tablas ni usa las funciones internas', async () => {
    await save(ana, `${APPLE}ana`); await plan(ana, [luz()]);
    for (const who of [null, ana, beto]) {
      for (const table of ['devices', 'alerts', 'push_setup', 'note_bells']) await expect(base.as(who, `select * from private.${table}`)).rejects.toThrow(/login_needed|permission denied/);
      for (const call of [`push_setup()`, `take_greeting('${ana.id}', '${APPLE}ana')`, `take_alerts('x')`, `finish_alerts('{}', '{}')`]) await expect(base.as(who, `select * from ${call}`)).rejects.toThrow(/login_needed|permission denied/);
      await expect(base.as(who, 'select private.ring_alerts()')).rejects.toThrow(/login_needed|permission denied/);
    }
    await expect(save(null, `${APPLE}x`)).rejects.toThrow(/login_needed/);
    await expect(plan(null, [luz()])).rejects.toThrow(/login_needed/);
  });

  it('cada quien cambia solo sus avisos', async () => {
    await plan(ana, [luz()]); await plan(beto, [luz({ title: 'Agua vence hoy' })]); await plan(beto, []);
    expect(await rows('select user_id, title from private.alerts')).toEqual([{ user_id: ana.id, title: 'Luz vence hoy' }]);
  });

  it('el servidor no le escribe a direcciones inventadas', async () => {
    for (const bad of ['http://web.push.apple.com/a', 'https://push.apple.com.malo.com/a', 'https://malo.com/push.apple.com/a', 'https://web.push.apple.com@malo.com/a', 'https://web.push.apple.com:22/a', 'https://127.0.0.1/a', 'https://xpush.apple.com/a', 'https://notify.windows.com.malo.com/a', `${APPLE}a\nhttps://malo.com`, `${APPLE}${'a'.repeat(1000)}`]) await expect(save(ana, bad), bad).rejects.toThrow(/devices_endpoint_check/);
    for (const good of [`${APPLE}QGuQyavXutnMH-9_x`, 'https://fcm.googleapis.com/fcm/send/abc:APA91b-x_y', 'https://updates.push.services.mozilla.com/wpush/v2/gAAA', 'https://wns2-bl2p.notify.windows.com/w/?token=BQY%2bx%3d']) await save(ana, good);
    await expect(save(ana, `${APPLE}k`, 'corta')).rejects.toThrow(/p256dh/);
    await expect(save(ana, `${APPLE}k`, P256DH, 'corta')).rejects.toThrow(/auth_check/);
  });

  it('pone tope a celulares, avisos y textos', async () => {
    for (let i = 0; i < 8; i++) await save(ana, `${APPLE}ana-${i}`);
    expect(await rows('select endpoint from private.devices')).toHaveLength(5);
    await expect(plan(ana, Array.from({ length: 61 }, (_, i) => luz({ title: `Pago ${i}` })))).rejects.toThrow(/too_many_rows/);
    for (const bad of [{ kind: 'otro' }, { title: '' }, { title: 'x'.repeat(161) }, { body: 'x'.repeat(601) }]) await expect(plan(ana, [luz(bad)])).rejects.toThrow();
    await plan(ana, [luz({ at: soon(-5), title: 'Pasado' }), luz({ at: soon(60 * 24 * 200), title: 'Lejano' }), luz(), luz()]);
    expect(await rows('select title from private.alerts')).toEqual([{ title: 'Luz vence hoy' }]);
  });

  it('si otra persona entra en el mismo celular, los avisos pasan a ser suyos', async () => {
    await save(ana, `${APPLE}prestado`); await save(beto, `${APPLE}prestado`);
    expect(await rows('select user_id from private.devices')).toEqual([{ user_id: beto.id }]);
  });

  it('borrar la cuenta borra celulares y avisos', async () => {
    await save(ana, `${APPLE}ana`); await plan(ana, [luz()]);
    await base.db.query('delete from auth.users where id = $1', [ana.id]);
    expect([await rows('select 1 from private.devices'), await rows('select 1 from private.alerts')]).toEqual([[], []]);
  });
});

describe('la función que manda los avisos', () => {
  it('exige sesión, y la clave del reloj no sirve desde una página', async () => {
    const { ask, handle } = server();
    expect((await ask({ do: 'key' })).status).toBe(401);
    expect((await ask({ do: 'hello', endpoint: 'x' }, as('inventado'))).status).toBe(401);
    expect((await ask({ do: 'key' }, as('de-ana'))).status).toBe(200);
    expect((await ask({ do: 'send' })).status).toBe(403);
    expect((await ask({ do: 'send' }, as('de-ana'))).status).toBe(403);
    expect((await ask({ do: 'send' }, { 'x-quenido-sender': 'inventada' })).status).toBe(400);
    expect((await ask({ do: 'send' }, { 'x-quenido-sender': await sender(), Origin: SITE })).status).toBe(403);
    expect([(await ask('{', as('de-ana'))).status, (await ask({ do: 'x'.repeat(2000) }, as('de-ana'))).status, (await ask({ do: 'otra' }, as('de-ana'))).status]).toEqual([400, 404, 404]);
    expect((await handle(new Request('https://servidor/avisos'))).status).toBe(405);
    const from = async (origin: string) => (await handle(new Request('https://servidor/avisos', { method: 'OPTIONS', headers: { Origin: origin } }))).headers.get('access-control-allow-origin');
    expect([await from(SITE), await from('https://malo.com')]).toEqual([SITE, null]);
  });

  it('crea una sola llave y nunca entrega la privada', async () => {
    const { ask } = server(), answers = [];
    for (let i = 0; i < 3; i++) answers.push(await (await ask({ do: 'key' }, as('de-ana'))).text());
    const [saved] = await rows<{ public_key: string; private_key: JsonWebKey }>('select public_key, private_key from private.push_setup');
    expect(new Set(answers)).toEqual(new Set([JSON.stringify({ key: saved!.public_key })]));
    expect(answers.join()).not.toContain(saved!.private_key.d);
  });

  it('el de prueba llega cifrado, solo a su dueño y sin repetirse', async () => {
    const { ask, posted } = server(), mine = await phone('ana');
    await save(ana, mine.device.endpoint, mine.device.p256dh, mine.device.auth);
    const hello = async (token: string) => (await ask({ do: 'hello', endpoint: mine.device.endpoint }, as(token))).json();
    expect(await hello('de-beto')).toEqual({ sent: 0 });
    expect(await hello('de-ana')).toEqual({ sent: 1 });
    expect(await hello('de-ana')).toEqual({ sent: 0 });
    expect(posted.map(({ url }) => url)).toEqual([mine.device.endpoint]);
    const body = posted[0]!.init.body as Uint8Array;
    expect(new TextDecoder().decode(body)).not.toContain('Avisos');
    expect(await mine.open(body)).toMatchObject({ web_push: 8030, notification: { title: '¡Avisos activados!', navigate: `${SITE}/` } });
  });

  it('un recordatorio sale a su hora, una vez, al celular correcto y abre su sección', async () => {
    const { ask, posted } = server(), hers = await phone('ana'), his = await phone('beto');
    await save(ana, hers.device.endpoint, hers.device.p256dh, hers.device.auth); await save(beto, his.device.endpoint, his.device.p256dh, his.device.auth);
    await ask({ do: 'key' }, as('de-ana'));
    await plan(ana, [luz()]); await plan(beto, [luz({ title: 'Mañana: Cine', kind: 'dates' })]);
    await base.db.exec('select private.ring_alerts()');
    expect(await rows('select * from net.asked')).toEqual([]);

    await arrive(); await base.db.exec('select private.ring_alerts()');
    const [asked] = await rows<{ url: string; headers: Record<string, string> }>('select * from net.asked');
    expect(asked!.url).toBe('https://servidor/avisos');
    const send = async () => (await ask({ do: 'send' }, asked!.headers)).json();
    expect(await send()).toEqual({ sent: 2 });
    expect(await send()).toEqual({ sent: 0 });
    expect(await rows('select * from private.alerts')).toEqual([]);
    const bodyFor = (device: Device) => posted.find(({ url }) => url === device.endpoint)!.init.body as Uint8Array;
    expect((await hers.open(bodyFor(hers.device))).notification).toMatchObject({ title: 'Luz vence hoy', navigate: `${SITE}/?aviso=bills` });
    expect((await his.open(bodyFor(his.device))).notification).toMatchObject({ title: 'Mañana: Cine', navigate: `${SITE}/?aviso=dates` });
    await expect(hers.open(bodyFor(his.device))).rejects.toThrow();
  });

  it('olvida los celulares que ya no existen y reintenta máximo tres veces', async () => {
    const gone = server(() => 410), broken = server(() => 0);
    await save(ana, `${APPLE}viejo`); await gone.ask({ do: 'key' }, as('de-ana')); await plan(ana, [luz()]); await arrive();
    const clock = { 'x-quenido-sender': await sender() };
    await gone.ask({ do: 'send' }, clock);
    expect(await rows('select 1 from private.devices')).toEqual([]);

    await save(ana, `${APPLE}nuevo`); await base.db.exec('update private.alerts set tries = 0, taken_at = null');
    for (let i = 0; i < 5; i++) { await broken.ask({ do: 'send' }, clock); await base.db.exec(`update private.alerts set taken_at = now() - interval '4 minutes'`); }
    expect(broken.posted).toHaveLength(3);
  });

  it('limpia lo que ya no sirve', async () => {
    await save(ana, `${APPLE}ana`); await plan(ana, [luz()]); await plan(beto, [luz()]); await arrive();
    await base.db.exec('select private.ring_alerts()');
    expect(await rows('select user_id from private.alerts')).toEqual([{ user_id: ana.id }]);
    await base.db.exec(`update private.alerts set at = now() - interval '3 hours'; select private.ring_alerts()`);
    expect(await rows('select 1 from private.alerts')).toEqual([]);
  });
});

describe('el aviso de una notica nueva', () => {
  const leave = (who: { id: string }, body = 'Te dejé café listo.') => base.as(who, 'insert into notes (body, paper) values ($1, $2)', [body, '#ffe34d']);
  const waiting = () => rows<{ user_id: string; kind: string; title: string; body: string; now: boolean }>('select user_id, kind, title, body, at <= now() as now from private.alerts order by at');
  const link = async () => { const { rows: [made] } = await base.as<{ code: string }>(ana, 'select code from create_invite()'); await base.as(beto, 'select join_nest($1)', [made!.code]); };
  const quiet = (who: { id: string }, endpoint: string, notes: boolean | null) => base.as(who, 'select save_device($1, $2, $3, $4)', [endpoint, P256DH, AUTH, notes]);
  const choices = () => rows<{ endpoint: string; notes: boolean }>('select endpoint, notes from private.devices order by endpoint');

  it('llega de una vez, solo a la pareja, sin lo que dice, y abre las noticas', async () => {
    const { ask, posted } = server(), hers = await phone('ana'), his = await phone('beto');
    await link(); await ask({ do: 'key' }, as('de-ana'));
    await save(ana, hers.device.endpoint, hers.device.p256dh, hers.device.auth); await save(beto, his.device.endpoint, his.device.p256dh, his.device.auth);
    await leave(ana, 'El anillo está en el cajón');
    const [asked] = await rows<{ headers: Record<string, string> }>('select headers from net.asked');
    expect(await (await ask({ do: 'send' }, asked!.headers)).json()).toEqual({ sent: 1 });
    expect(posted.map(({ url }) => url)).toEqual([his.device.endpoint]);
    const { notification } = await his.open(posted[0]!.init.body as Uint8Array);
    expect(notification).toMatchObject({ title: 'Ana te dejó una notica', navigate: `${SITE}/?aviso=notes` });
    expect(JSON.stringify(notification)).not.toMatch(/anillo|cajón/);
    expect(await waiting()).toEqual([]);
  });

  it('varias seguidas se juntan y no llueven avisos', async () => {
    const { ask } = server();
    await link(); await ask({ do: 'key' }, as('de-ana')); await save(beto, `${APPLE}beto`);
    const clock = { 'x-quenido-sender': await sender() };
    for (let i = 0; i < 3; i++) await leave(ana);
    expect(await waiting()).toMatchObject([{ user_id: beto.id, title: 'Ana te dejó varias noticas', now: true }]);
    await ask({ do: 'send' }, clock);
    for (let i = 0; i < 20; i++) await leave(ana);
    expect(await waiting()).toMatchObject([{ user_id: beto.id, title: 'Ana te dejó varias noticas', now: false }]);
    expect(await (await ask({ do: 'send' }, clock)).json()).toEqual({ sent: 0 });
    expect(await rows('select 1 from net.asked')).toHaveLength(1);

    await arrive(); await base.db.exec('select private.ring_alerts()'); await ask({ do: 'send' }, clock);
    await base.db.exec(`update private.note_bells set rings_at = now() - interval '3 minutes'`);
    await leave(ana);
    expect(await waiting()).toMatchObject([{ title: 'Ana te dejó una notica', now: true }]);
  });

  it('no sale si nadie lo puede recibir', async () => {
    await save(ana, `${APPLE}ana`); await leave(ana);
    expect(await waiting()).toEqual([]);
    await link(); await leave(ana);
    expect(await waiting()).toEqual([]);
    await quiet(beto, `${APPLE}beto`, false); await leave(ana);
    expect(await waiting()).toEqual([]);
    expect(await rows('select 1 from public.notes')).toHaveLength(3);
  });

  it('cada celular guarda si los quiere, y solo llegan donde están prendidos', async () => {
    const { ask, posted } = server();
    await link(); await ask({ do: 'key' }, as('de-ana'));
    await quiet(beto, `${APPLE}a`, false); await quiet(beto, `${APPLE}b`, null);
    await quiet(beto, `${APPLE}a`, null); await save(beto, `${APPLE}a`);
    expect(await choices()).toEqual([{ endpoint: `${APPLE}a`, notes: false }, { endpoint: `${APPLE}b`, notes: true }]);
    await leave(ana); await ask({ do: 'send' }, { 'x-quenido-sender': await sender() });
    expect(posted.map(({ url }) => url)).toEqual([`${APPLE}b`]);
    await quiet(ana, `${APPLE}a`, null);
    expect((await choices())[0]).toEqual({ endpoint: `${APPLE}a`, notes: true });
  });

  it('nadie los inventa ni los borra al guardar los suyos', async () => {
    await link(); await save(beto, `${APPLE}beto`); await leave(ana);
    await base.db.exec(`update private.alerts set at = now() + interval '1 minute'`);
    await plan(beto, [luz({ kind: 'notes', title: 'Inventado' }), luz()]); await plan(beto, []);
    expect(await waiting()).toMatchObject([{ kind: 'notes', title: 'Ana te dejó una notica' }]);
    await expect(base.as(ana, 'select private.tell_note()')).rejects.toThrow(/permission denied|trigger/);
  });

  it('si el aviso falla, la notica se guarda igual', async () => {
    await link(); await save(beto, `${APPLE}beto`);
    await base.db.exec('alter table private.note_bells rename to otra');
    try { await leave(ana); } finally { await base.db.exec('alter table private.otra rename to note_bells'); }
    expect(await rows('select body from public.notes')).toEqual([{ body: 'Te dejé café listo.' }]);
    expect(await waiting()).toEqual([]);
  });
});
