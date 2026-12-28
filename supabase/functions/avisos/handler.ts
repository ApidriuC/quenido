import { makeKeys, seal, signature, type Device, type PushKeys } from './push.ts';

type Alert = Device & { id: string; kind: string; title: string; body: string };
type Setup = { public_key: string; private_key: JsonWebKey };
type Words = { title: string; body: string; open: string };
export type Tools = {
  site: string; url: string; origins: string[]; now: () => Date;
  userOf: (token: string) => Promise<string | null>;
  call: <T>(name: string, args: object) => Promise<T>;
  post: (url: string, init: RequestInit) => Promise<Response>;
};

const LONGEST = 1500, HELLO = { title: '¡Avisos activados!', body: 'Así les llegarán los recordatorios de Quenido.' };

export function createHandler({ site, url, origins, now, userOf, call, post }: Tools) {
  const keys = async (): Promise<PushKeys> => {
    let [saved] = await call<Setup[]>('push_setup', {});
    if (!saved) { const made = await makeKeys(); [saved] = await call<Setup[]>('push_setup', { p_public: made.public, p_private: made.private, p_url: url }); }
    if (!saved) throw new Error('sin llaves');
    return { public: saved.public_key, private: saved.private_key };
  };

  const send = async (device: Device, { title, body, open }: Words, own: PushKeys): Promise<'sent' | 'gone' | 'failed'> => {
    try {
      const message = JSON.stringify({ web_push: 8030, notification: { title, body, lang: 'es', navigate: `${site}/${open}`, silent: false } });
      const reply = await post(device.endpoint, {
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000), body: await seal(message, device),
        headers: { Authorization: await signature(device.endpoint, own, site, now()), TTL: '43200', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' },
      });
      await reply.body?.cancel();
      return reply.ok ? 'sent' : reply.status === 404 || reply.status === 410 ? 'gone' : 'failed';
    } catch { return 'failed'; }
  };

  const greet = async (user: string, endpoint: string) => {
    const [device] = await call<Device[]>('take_greeting', { p_user: user, p_endpoint: endpoint });
    if (!device) return { sent: 0 };
    const how = await send(device, { ...HELLO, open: '' }, await keys());
    if (how === 'gone') await call('finish_alerts', { p_sent: [], p_gone: [device.endpoint] });
    return { sent: how === 'sent' ? 1 : 0 };
  };

  const deliver = async (sender: string) => {
    const alerts = await call<Alert[]>('take_alerts', { p_sender: sender });
    if (!alerts.length) return { sent: 0 };
    const own = await keys(), results = await Promise.all(alerts.map(async (alert) => ({ alert, how: await send(alert, { title: alert.title, body: alert.body, open: `?aviso=${alert.kind}` }, own) })));
    const sent = [...new Set(results.filter(({ how }) => how === 'sent').map(({ alert }) => alert.id))], gone = [...new Set(results.filter(({ how }) => how === 'gone').map(({ alert }) => alert.endpoint))];
    await call('finish_alerts', { p_sent: sent, p_gone: gone });
    return { sent: sent.length };
  };

  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin') ?? '';
    const headers: Record<string, string> = { 'Cache-Control': 'no-store', Vary: 'Origin', ...(origins.includes(origin) && { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST' }) };
    const say = (body: object, status = 200) => Response.json(body, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return say({ code: 'not_allowed' }, 405);
    try {
      const text = await request.text(), { do: wanted, endpoint } = (text.length <= LONGEST ? JSON.parse(text) : {}) as { do?: unknown; endpoint?: unknown };
      if (wanted === 'send') {
        const sender = request.headers.get('x-quenido-sender');
        return sender && !origin ? say(await deliver(sender)) : say({ code: 'not_allowed' }, 403);
      }
      const user = await userOf(request.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '');
      if (!user) return say({ code: 'login_needed' }, 401);
      if (wanted === 'key') return say({ key: (await keys()).public });
      if (wanted === 'hello' && typeof endpoint === 'string') return say(await greet(user, endpoint));
      return say({ code: 'not_found' }, 404);
    } catch { return say({ code: 'unexpected' }, 400); }
  };
}
