import { describe, expect, it } from 'vitest';
import { GOAL_COLORS } from '../src/domain/goals/goals';
import { coinPose, eggPose, idlePose, letterPose, moodOf, notePose, pushPose, tossPose, type Pose } from '../src/presentation/art/idle';
import { blend } from '../src/presentation/theme/blend';

const STEPS = 200, frames = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS), REST: Pose = { lean: 0, hop: 0, squash: 1 };
const poses: Record<string, (at: number) => Pose> = {
  'el pajarito': idlePose, 'el segundo pajarito': (at) => idlePose(at, 0.14), 'quien lanza la moneda': (at) => tossPose(at, false), 'quien la recibe': (at) => tossPose(at, true),
  ...Object.fromEntries((['calm', 'eager', 'born'] as const).flatMap((mood) => [0, 0.21].map((late) => [`el huevito ${mood} con ${late} de espera`, (at: number) => eggPose(at, late, mood)]))),
};

describe('los muñequitos en reposo', () => {
  it.each(Object.entries(poses))('%s arranca y termina quieto, sin saltos bruscos', (_, pose) => {
    for (const edge of [pose(0), pose(1)]) for (const key of ['lean', 'hop', 'squash'] as const) expect(edge[key]).toBeCloseTo(REST[key], 6);
    for (let i = 1; i <= STEPS; i++) {
      const now = pose(frames[i]!), before = pose(frames[i - 1]!);
      expect(Math.abs(now.lean - before.lean)).toBeLessThan(2.2);
      expect(Math.abs(now.hop - before.hop)).toBeLessThan(2.2);
      expect(now.hop).toBeGreaterThanOrEqual(0);
      expect(now.squash).toBeGreaterThan(0.85);
    }
  });
  it('la moneda va, vuelve y solo se ve mientras vuela', () => {
    expect([coinPose(0), coinPose(0.5), coinPose(1)].map(({ glow }) => glow)).toEqual([0, 0, 0]);
    expect([coinPose(0).side, coinPose(0.49).side, coinPose(0.51).side, coinPose(1).side]).toEqual([0, 1, 1, 0]);
    expect(coinPose(0.27)).toMatchObject({ glow: 1 });
    expect(coinPose(0.27).rise).toBeCloseTo(1, 9);
  });
  it('el carrito vuelve a su puesto y la carta se queda derecha', () => {
    for (const at of [0, 1]) { for (const value of Object.values(pushPose(at))) expect(value).toBeCloseTo(0, 6); expect(letterPose(at)).toMatchObject({ glow: 0 }); expect(letterPose(at).turn).toBeCloseTo(0, 6); }
    expect(Math.max(...frames.map((at) => pushPose(at).roll))).toBe(1);
  });
  it('el huevito cambia de ánimo a medida que se llena', () => {
    expect([0, 59, 60, 99, 100, 140].map(moodOf)).toEqual(['calm', 'calm', 'eager', 'eager', 'born', 'born']);
  });
});

describe('el color del huevito', () => {
  it('se nota aunque la meta esté en cero, y cada color da un cascarón distinto', () => {
    const shells = GOAL_COLORS.map((color) => blend(color, '#ffffff', 0.55));
    expect(new Set(shells).size).toBe(GOAL_COLORS.length);
    for (const [i, shell] of shells.entries()) { expect(shell).toMatch(/^#[0-9a-f]{6}$/); expect(shell).not.toBe(GOAL_COLORS[i]); expect(shell).not.toBe('#ffffff'); }
  });
  it('mezclar con nada deja el color igual y mezclar todo da el otro', () => {
    expect([blend('#0a10ff', '#ffffff', 0), blend('#0a10ff', '#451031', 1)]).toEqual(['#0a10ff', '#451031']);
  });
});

it('la notica se balancea a los dos lados, cada vez menos, y vuelve a su inclinación', () => {
  const swings = frames.map((at) => notePose(at, -2).lean + 2), half = STEPS / 2;
  expect(swings[0]).toBeCloseTo(0);
  expect(swings[STEPS]).toBeCloseTo(0);
  expect(Math.max(...swings)).toBeGreaterThan(2);
  expect(Math.min(...swings)).toBeLessThan(-1);
  expect(Math.max(...swings.slice(half).map(Math.abs))).toBeLessThan(Math.max(...swings.slice(0, half).map(Math.abs)) / 2);
});
