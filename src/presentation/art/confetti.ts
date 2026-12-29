import { ease, part } from './tempo';

export const CHEER_LASTS = 2800, BITS = 20;
const APEX = 0.27;

// Siempre da lo mismo para cada papelito: parece al azar, pero no cambia mientras vuela.
const chance = (bit: number, salt: number) => { const n = Math.sin((bit + 1) * 127.1 + salt * 311.7) * 43758.5453; return n - Math.floor(n); };

// De 0 a 1: sale del letrero hacia arriba, frena, cae girando y se desvanece. Las medidas son desde el centro del letrero.
export function bitPose(bit: number, at: number) {
  const side = (bit / (BITS - 1)) * 2 - 1, starts = 0.05 + chance(bit, 1) * 0.05, p = part(starts, 0.94, at), up = part(0, APEX, p), down = part(APEX, 1, p);
  const high = 118 - Math.abs(side) * 48 + chance(bit, 2) * 24, low = 100 + chance(bit, 3) * 80;
  return {
    x: side * 28 + (side * 135 + (chance(bit, 4) - 0.5) * 40) * (1 - (1 - p) ** 2.4) + Math.sin(down * Math.PI * 3 + bit) * 9 * down,
    y: -high * (1 - (1 - up) ** 2) + (high + low) * down ** 1.4,
    turn: (chance(bit, 5) - 0.5) * 1100 * p + bit * 40,
    flip: 0.3 + 0.7 * Math.abs(Math.cos(p * Math.PI * (2 + chance(bit, 6) * 2))),
    size: ease(0, 0.07, p),
    glow: 1 - part(0.62, 1, p),
  };
}

export const signPose = (at: number) => { const out = ease(0.82, 0.97, at); return { glow: part(0, 0.05, at) - out, size: 0.8 + 0.2 * ease(0, 0.07, at) + 0.05 * Math.sin(Math.PI * part(0.05, 0.15, at)), drop: out * 14 }; };
