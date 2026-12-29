import { beat, ease, part } from './tempo';

export const KISS_LASTS = 1800, KISS_REST = 2500, KISS_NEARS = 0.47;

// De 0 a 1: se echan para atrás, se dan el piquito, el corazón late dos veces y todo vuelve a su puesto.
export function kissPose(at: number) {
  const back = ease(0, 0.14, at) - ease(0.14, 0.32, at), near = ease(0.16, 0.34, at) - ease(0.62, 0.84, at);
  return { lean: near * 7 - back * 9, step: near * 2 - back * 9, shut: at > 0.26 && at < 0.7, heart: 1 + 0.5 * beat(0.34, 0.48, at) + 0.32 * beat(0.5, 0.64, at), rise: at < 0.36 ? 0 : part(0.36, 0.98, at) };
}
export type KissPose = ReturnType<typeof kissPose>;

// Deja pasar un toque solo si ya terminó el beso anterior y su pausa.
export function kissGate(clock: () => number) {
  let next = -Infinity;
  return () => {
    const now = clock();
    if (now < next) return false;
    next = now + KISS_LASTS + KISS_REST;
    return true;
  };
}
