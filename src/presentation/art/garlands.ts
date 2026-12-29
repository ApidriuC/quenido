type Line = { from: number; to: number; y: number; sag: number; count: number };

const FLAGS = ['#e01e63', '#ffd63d', '#2b50f0', '#ffffff', '#ff6148'], LIGHTS = ['#ffd63d', '#ff7aa8', '#8fd0ff', '#ffffff'], BULBS = 9;
const WIRE = [[80, 276], [196, 352], [312, 276]] as const, tidy = (value: number) => Number(value.toFixed(1)), spot = (point: readonly [number, number]) => point.map(tidy).join(' ');

export const RIBBONS: Line = { from: -14, to: 404, y: 184, sag: 20, count: 14 };

// Una banderita cada cierto trecho de la cuerda, colgada de sus dos puntas.
export function flagLine({ from, to, y, sag, count }: Line) {
  const at = (share: number): [number, number] => [from + (to - from) * share, y + 4 * sag * share * (1 - share)];
  const flags = Array.from({ length: count }, (_, i) => {
    const a = at((i + 0.14) / count), z = at((i + 0.86) / count);
    return { d: `M${spot(a)}L${spot(z)}L${spot([(a[0] + z[0]) / 2, (a[1] + z[1]) / 2 + 26])}Z`, fill: FLAGS[i % FLAGS.length]! };
  });
  return { cord: `M${spot(at(0))}Q${spot([(from + to) / 2, y + 2 * sag])} ${spot(at(1))}`, flags };
}

export function bulbs() {
  const at = (t: number, axis: 0 | 1) => (1 - t) ** 2 * WIRE[0][axis] + 2 * t * (1 - t) * WIRE[1][axis] + t * t * WIRE[2][axis];
  return {
    wire: `M${spot(WIRE[0])}Q${spot(WIRE[1])} ${spot(WIRE[2])}`,
    spots: Array.from({ length: BULBS }, (_, i) => { const t = 0.05 + (i * 0.9) / (BULBS - 1); return { x: tidy(at(t, 0)), y: tidy(at(t, 1)), fill: LIGHTS[i % LIGHTS.length]! }; }),
  };
}

export const petalSpots = () => Array.from({ length: 5 }, (_, i) => { const angle = ((i * 72 - 90) * Math.PI) / 180; return [tidy(Math.cos(angle) * 7.4), tidy(Math.sin(angle) * 7.4)] as const; });

// Va en pasos de una quinta de grado: menos no se nota y obligaría a dibujar de más.
export const turnAt = (at: number) => tidy(Math.round(Math.sin(at * 2 * Math.PI) * 20) / 5);
export const BLINKS = 3;
