import { beat, ease, part } from './tempo';

export const WAKE_LASTS = 3000, WINK_EVERY = 3600, WINK_LASTS = 150, LATE = 0.05;

// De 0 a 1: duermen, abren los ojos, se mecen, dan un brinquito y se acercan a mirarse.
export function wakePose(at: number, late = 0) {
  const t = at - late, sway = part(0.2, 0.52, t), near = ease(0.66, 0.76, t) - ease(0.86, 0.95, t);
  return {
    shut: t < 0.16 || (t > 0.72 && t < 0.77),
    lean: Math.sin(sway * Math.PI * 4) * (1 - sway) * 9 + near * 6,
    hop: beat(0.52, 0.64, t) * 14,
    squash: 1 - 0.07 * beat(0.46, 0.53, t) - 0.05 * beat(0.63, 0.7, t),
  };
}
export type WakePose = ReturnType<typeof wakePose>;

export const wakeHeart = (at: number) => ({ size: ease(0.68, 0.76, at) + 0.25 * beat(0.76, 0.84, at), rise: part(0.7, 0.98, at), glow: 1 - ease(0.86, 0.98, at) });
