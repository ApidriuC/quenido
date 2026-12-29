import { describe, expect, it } from 'vitest';
import { KISS_LASTS, KISS_REST, kissGate, kissPose } from '../src/presentation/art/kiss';

describe('el besito', () => {
  it('empieza y termina en la misma posición, sin brincos en el camino', () => {
    const rest = { lean: 0, step: 0, shut: false, heart: 1 }, end = kissPose(1);
    expect(kissPose(0)).toEqual({ ...rest, rise: 0 });
    expect(end).toMatchObject({ shut: false, rise: 1 });
    for (const [key, value] of [['lean', 0], ['step', 0], ['heart', 1]] as const) expect(end[key]).toBeCloseTo(value, 9);
    for (let i = 1; i <= 108; i++) expect(Math.abs(kissPose(i / 108).lean - kissPose((i - 1) / 108).lean)).toBeLessThan(2);
  });

  it('por más que toquen, no se repite hasta que pase la pausa', () => {
    let now = 5_000;
    const open = kissGate(() => now), passed: number[] = [];
    for (; now < 5_000 + 3 * (KISS_LASTS + KISS_REST); now += 50) if (open()) passed.push(now - 5_000);
    expect(passed).toEqual([0, 4_300, 8_600]);
  });
});
