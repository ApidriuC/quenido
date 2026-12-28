import type { KeyValueStore } from '../../application/ports';

const CHUNK = 1800;

// El llavero rechaza valores de más de 2048 bytes: la sesión se guarda en partes y el conteo se escribe al final.
export function createChunkedStore(vault: KeyValueStore): KeyValueStore {
  const size = async (key: string) => Number(await vault.read(`${key}.size`)) || 0;
  const drop = async (key: string, from: number, to: number) => {
    for (let i = from; i < to; i++) await vault.remove(`${key}.${i}`);
  };
  // En fila: leer la sesión a mitad de una escritura la daría por perdida.
  let line: Promise<unknown> = Promise.resolve();
  const inLine = <T>(work: () => Promise<T>): Promise<T> => {
    const turn = line.then(work);
    line = turn.catch(() => undefined);
    return turn;
  };
  return {
    read: (key) => inLine(async () => {
      const total = await size(key);
      if (!total) return null;
      const pieces = await Promise.all(Array.from({ length: total }, (_, i) => vault.read(`${key}.${i}`)));
      if (pieces.some((piece) => piece === null)) return null;
      try { return decodeURIComponent(pieces.join('')); } catch { return null; }
    }),
    write: (key, value) => inLine(async () => {
      const plain = encodeURIComponent(value), total = Math.max(1, Math.ceil(plain.length / CHUNK)), before = await size(key);
      await vault.remove(`${key}.size`);
      for (let i = 0; i < total; i++) await vault.write(`${key}.${i}`, plain.slice(i * CHUNK, (i + 1) * CHUNK));
      await vault.write(`${key}.size`, String(total));
      await drop(key, total, before);
    }),
    remove: (key) => inLine(async () => {
      const total = await size(key);
      await vault.remove(`${key}.size`);
      await drop(key, 0, total);
    }),
  };
}
