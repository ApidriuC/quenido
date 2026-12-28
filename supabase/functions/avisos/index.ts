import { createHandler } from './handler.ts';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };

const SITE = 'https://quenido.pages.dev';
const base = Deno.env.get('SUPABASE_URL')!, secret = (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!) as { default: string }).default;

Deno.serve(createHandler({
  site: SITE, url: `${base}/functions/v1/avisos`, origins: [SITE], now: () => new Date(), post: fetch,
  async userOf(token) {
    if (!token) return null;
    const reply = await fetch(`${base}/auth/v1/user`, { headers: { apikey: secret, Authorization: `Bearer ${token}` } });
    return reply.ok ? ((await reply.json()) as { id?: string }).id ?? null : null;
  },
  async call<T>(name: string, args: object) {
    const reply = await fetch(`${base}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: secret, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!reply.ok) throw new Error(`${name} ${reply.status}`);
    return (reply.status === 204 ? null : await reply.json()) as T;
  },
}));
