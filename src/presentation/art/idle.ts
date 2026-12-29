import { beat, ease, part } from './tempo';

export type Pose = { lean: number; hop: number; squash: number };

export const IDLE_LASTS = 2200, IDLE_REST = 3800;
// De 0 a 1: se mece a los dos lados, se agacha, da un brinco con rebote y se acomoda.
export function idlePose(at: number, late = 0): Pose {
  const t = at - late;
  return {
    lean: 6 * beat(0, 0.28, t) - 5 * beat(0.24, 0.46, t),
    hop: 15 * beat(0.52, 0.66, t) + 4 * beat(0.66, 0.74, t),
    squash: 1 - 0.09 * beat(0.42, 0.52, t) - 0.08 * beat(0.64, 0.72, t),
  };
}

export type EggMood = 'calm' | 'eager' | 'born';
export const moodOf = (percent: number): EggMood => (percent >= 100 ? 'born' : percent >= 60 ? 'eager' : 'calm');

// El tranquilo se balancea, el que está por nacer se sacude y el que ya nació brinca.
export function eggPose(at: number, late: number, mood: EggMood): Pose {
  const t = at - late, swing = part(0, 0.62, t), fade = Math.sin(Math.PI * swing);
  if (mood === 'born') return { lean: 7 * beat(0, 0.24, t) - 7 * beat(0.24, 0.48, t), hop: 13 * beat(0.04, 0.22, t) + 13 * beat(0.28, 0.46, t) + 4 * beat(0.46, 0.54, t), squash: 1 - 0.08 * beat(0.2, 0.3, t) - 0.08 * beat(0.44, 0.52, t) };
  if (mood === 'eager') return { lean: Math.sin(swing * Math.PI * 12) * fade * 6, hop: 7 * beat(0.62, 0.72, t), squash: 1 - 0.07 * beat(0.54, 0.62, t) - 0.05 * beat(0.7, 0.76, t) };
  return { lean: Math.sin(swing * Math.PI * 4) * fade * 8, hop: 0, squash: 1 };
}

export const TOSS_LASTS = 3000, TOSS_REST = 3200;
const nod = (from: number, t: number) => ({ lean: 9 * beat(from, from + 0.13, t), hop: 8 * beat(from + 0.02, from + 0.12, t), squash: 1 - 0.07 * beat(from - 0.05, from + 0.02, t) });
const both = (a: Pose, b: Pose): Pose => ({ lean: a.lean + b.lean, hop: a.hop + b.hop, squash: a.squash + b.squash - 1 });
export const tossPose = (at: number, second: boolean) => both(nod(second ? 0.36 : 0.06, at), nod(second ? 0.52 : 0.82, at));

// La moneda va de un pajarito al otro, desaparece mientras la tiene y vuelve. «side» es 0 de un lado y 1 del otro.
export function coinPose(at: number) {
  const going = part(0.12, 0.42, at), coming = part(0.58, 0.88, at), back = at > 0.5, flight = back ? coming : going;
  return { side: back ? 1 - coming : going, rise: 4 * flight * (1 - flight), turn: Math.cos(flight * Math.PI * 4), glow: ease(0, 0.08, flight) * (1 - ease(0.92, 1, flight)) };
}

export const PUSH_LASTS = 2600, PUSH_REST = 3000;
// Empuja el carrito a pasitos, frena en seco (lo de adentro brinca) y se devuelve.
export const pushPose = (at: number) => ({
  roll: ease(0.04, 0.44, at) - ease(0.66, 0.96, at),
  step: Math.abs(Math.sin(part(0.04, 0.44, at) * Math.PI * 3)) * 4 + Math.abs(Math.sin(part(0.66, 0.96, at) * Math.PI * 2)) * 3,
  lean: 7 * beat(0.02, 0.5, at) - 4 * beat(0.44, 0.58, at),
  jump: 7 * beat(0.42, 0.52, at) + 3 * beat(0.52, 0.59, at),
});

export const letterPose = (at: number) => ({ turn: 9 * Math.sin(part(0.08, 0.5, at) * Math.PI * 4) * Math.sin(Math.PI * part(0.08, 0.5, at)), rise: part(0.5, 1, at), glow: ease(0.5, 0.58, at) * (1 - ease(0.8, 0.98, at)) });

export const NOTE_LASTS = 1800, NOTE_REST = 3600;
// Cuelga del corazoncito: se balancea cada vez menos y vuelve a su inclinación.
export function notePose(at: number, rest: number): Pose {
  const swing = part(0.02, 0.9, at);
  return { lean: rest + Math.sin(swing * Math.PI * 5) * (1 - swing) ** 1.4 * 6, hop: 0, squash: 1 };
}
