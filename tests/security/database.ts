import { readdirSync, readFileSync } from 'node:fs';
import { PGlite, type Results } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const folder = new URL('../../supabase/migrations/', import.meta.url);

export const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create role authenticator noinherit login; grant anon, authenticated, service_role to authenticator;
  create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, encrypted_password text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}', created_at timestamptz not null default now(), updated_at timestamptz);
  create schema extensions; create extension pgcrypto with schema extensions;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export type Who = { id: string } | null;

export const migrations = () => readdirSync(folder).sort().map((file) => readFileSync(new URL(file, folder), 'utf8'));

export async function openDatabase() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE);
  for (const sql of migrations()) await db.exec(sql);

  const signUp = async (name: string, confirmed = true) => {
    const { rows } = await db.query<{ id: string }>(
      `insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1, 'primera', ${confirmed ? 'now()' : 'null'}, $2) returning id`,
      [`${name.toLowerCase()}@ejemplo.com`, { full_name: name }],
    );
    return { id: rows[0]!.id };
  };

  const as = async <T = Record<string, unknown>>(who: Who, sql: string, params: unknown[] = [], options: { method?: string; loginAge?: number } = {}): Promise<Results<T>> =>
    db.transaction(async (tx) => {
      const claims = who ? { sub: who.id, role: 'authenticated', amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) - (options.loginAge ?? 0) }] } : { role: 'anon' };
      await tx.query(`select set_config('request.jwt.claims', $1, true), set_config('request.method', $2, true), set_config('role', $3, true)`, [
        JSON.stringify(claims), options.method ?? (/^\s*(select \*|select count|select [a-z_, ]+ from)/i.test(sql) ? 'GET' : 'POST'), who ? 'authenticated' : 'anon',
      ]);
      await tx.query('select private.check_request()');
      return tx.query<T>(sql, params);
    });

  return { db, signUp, as };
}

export type Database = Awaited<ReturnType<typeof openDatabase>>;
