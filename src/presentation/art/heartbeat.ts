import { ease, part } from './tempo';

export const PULSE_LASTS = 3400;
// Qué tan grande es cada cosita que flota y en qué momento sale.
export const FLOATS = [{ size: 14, from: 0 }, { size: 20, from: 0.3 }, { size: 12, from: 0.62 }] as const;

// Dos golpecitos seguidos, como un latido, y una pausa.
export const pulse = (at: number) => 1 + 0.2 * Math.sin(Math.PI * part(0, 0.09, at)) + 0.13 * Math.sin(Math.PI * part(0.11, 0.21, at));

export function floatPose(from: number, at: number) {
  const p = (at - from + 1) % 1;
  return { rise: p, sway: Math.sin(p * Math.PI * 3) * 5, glow: ease(0, 0.18, p) * (1 - part(0.6, 1, p)) * 0.75 };
}

export const coinTurn = (from: number, at: number) => Math.cos(((at - from + 1) % 1) * Math.PI * 4);

// Un brinquito y un rebote corto, y el resto del tiempo quieto.
export const hop = (at: number) => 5 * Math.sin(Math.PI * part(0.6, 0.76, at)) + 2 * Math.sin(Math.PI * part(0.76, 0.86, at));
