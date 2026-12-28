import { createClient } from '@supabase/supabase-js';
import type { Database } from './database';

const MAX_ROWS = 500;
const SIGNS: Record<string, string> = { eq: '=', gte: '>=', lte: '<=' };
const name = (text: string) => { if (!/^[a-z_]+$/.test(text)) throw new Error(`nombre inesperado: ${text}`); return text; };
const names = (text: string) => text.split(',').map((part) => name(part.trim())).join(', ');

// Traduce a SQL las pocas formas de solicitud que usa la app, como lo haría el servidor.
export function connect(base: Database, who: { id: string }, onRequest: (method: string, path: string) => void = () => undefined) {
  const answer = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input)), method = init.method ?? 'GET', path = url.pathname.replace('/rest/v1/', ''), ask = url.searchParams, args: unknown[] = [];
    const body = (init.body ? JSON.parse(String(init.body)) : {}) as Record<string, unknown>, keys = Object.keys(body);
    const single = new Headers(init.headers).get('accept')?.includes('vnd.pgrst.object');
    const put = (value: unknown) => `$${args.push(value)}`;
    const test = (column: string, rule: string) => { const [, sign = '', value] = /^([a-z]+)\."?(.*?)"?$/.exec(rule) ?? [], kind = column.endsWith('_at') ? 'timestamptz' : 'text'; return `${name(column)}::${kind} ${SIGNS[sign]!} ${put(value)}::${kind}`; };
    const where = () => {
      const rules = [...ask].filter(([key]) => !['select', 'order', 'limit', 'offset', 'or'].includes(key)).map(([key, rule]) => test(key, rule));
      const either = ask.get('or')?.slice(1, -1).split(',').map((rule) => test(rule.slice(0, rule.indexOf('.')), rule.slice(rule.indexOf('.') + 1)));
      const all = either ? [...rules, `(${either.join(' or ')})`] : rules;
      return all.length ? ` where ${all.join(' and ')}` : '';
    };
    const back = ask.get('select') ? ` returning ${names(ask.get('select')!)}` : '';
    const run = async (sql: string) => (await base.as<{ row: Record<string, unknown> }>(who, sql, args, { method })).rows;
    const change = async (sql: string) => (back ? run(`with changed as (${sql}${back}) select to_jsonb(changed) as row from changed`) : run(sql));
    onRequest(method, path);
    try {
      let rows: Record<string, unknown>[];
      if (path.startsWith('rpc/')) {
        const call = name(path.slice(4)), values = method === 'GET' ? Object.fromEntries(ask) : body, given = Object.keys(values).map((key) => `${name(key)} => ${put(values[key])}`).join(', ');
        rows = (await base.as(who, `select * from ${call}(${given})`, args, { method })).rows;
        if (!['create_invite', 'month_totals'].includes(call)) return Response.json(rows[0]?.[call] ?? null);
      } else if (method === 'GET') {
        const order = ask.get('order')?.split(',').map((rule) => { const [column = '', way = 'asc'] = rule.split('.'); return `${name(column)} ${name(way)}`; }).join(', ');
        const top = Math.min(MAX_ROWS, Number(ask.get('limit') ?? MAX_ROWS)), skip = Number(ask.get('offset') ?? 0);
        rows = (await run(`select to_jsonb(r) as row from (select ${names(ask.get('select')!)} from ${name(path)}${where()}${order ? ` order by ${order}` : ''} limit ${top} offset ${skip}) r`)).map(({ row }) => row);
      } else {
        const table = name(path), sql = method === 'POST' ? `insert into ${table} (${keys.map(name).join(', ')}) values (${keys.map((key) => put(body[key])).join(', ')})`
          : method === 'PATCH' ? `update ${table} set ${keys.map((key) => `${name(key)} = ${put(body[key])}`).join(', ')}${where()}` : `delete from ${table}${where()}`;
        rows = (await change(sql)).map(({ row }) => row);
        if (!back) return new Response(null, { status: 204 });
      }
      return Response.json(single ? rows[0] : rows);
    } catch (error) {
      const { message, code } = error as { message: string; code: string };
      const custom = code === 'PGRST' ? (JSON.parse(message) as { code: string; message: string }) : { code, message };
      return Response.json(custom, { status: 400 });
    }
  };
  return createClient('https://abcdefghijklmnopqrst.supabase.co', `sb_publishable_${'x'.repeat(24)}`, { global: { fetch: answer as typeof fetch }, auth: { persistSession: false } });
}
