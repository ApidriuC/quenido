import { done, fail, ok, type Result } from '../../domain/shared/result';
import { connection } from '../connection/connection';
import { isRepeated, toFailure, type RemoteError } from './errors';

export type Reply<T> = { data: T; error: RemoteError | null };

const PAGE = 500, MAX_PAGES = 20;

export const settle = async <T>(request: PromiseLike<Reply<T>>): Promise<Result<T>> => {
  if (!connection.on()) return fail('offline');
  try { const { data, error } = await request; return error ? toFailure(error) : ok(data); } catch (error) { return toFailure(error as Error); }
};

export const quiet = async (request: PromiseLike<Reply<unknown>>): Promise<Result> => { const reply = await settle(request); return reply.ok ? done : reply; };

export const changeOne = async (request: PromiseLike<Reply<{ id: string }[] | null>>): Promise<Result> => {
  const reply = await settle(request);
  if (!reply.ok) return reply;
  return reply.value?.length ? done : fail('not_found');
};

// Si la respuesta de un intento anterior se perdió, la fila ya existe: se actualiza en vez de duplicarla.
export const addOnce = async (request: PromiseLike<Reply<unknown>>, update: () => Promise<Result>): Promise<Result> => {
  if (!connection.on()) return fail('offline');
  try { const { error } = await request; return !error ? done : isRepeated(error) ? update() : toFailure(error); } catch (error) { return toFailure(error as Error); }
};

// El servidor entrega máximo 500 filas por solicitud: sin pedir el resto, los saldos saldrían mal sin avisar.
export async function everyRow<T extends { id: string }>(ask: (from: number, to: number) => PromiseLike<Reply<T[] | null>>): Promise<Result<T[]>> {
  const found = new Map<string, T>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const reply = await settle(ask(page * PAGE, page * PAGE + PAGE - 1));
    if (!reply.ok) return reply;
    const rows = reply.value ?? [];
    rows.forEach((row) => found.set(row.id, row));
    if (rows.length < PAGE) return ok([...found.values()]);
  }
  return fail('too_many_rows');
}
