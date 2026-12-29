import { expect, it } from 'vitest';
import { FLOATS, floatPose, hop, pulse } from '../src/presentation/art/heartbeat';

const STEPS = Array.from({ length: 101 }, (_, i) => i / 100);

it('el corazón late dos veces, descansa y termina como empezó', () => {
  const beats = STEPS.map(pulse), tops = beats.filter((size, i) => size > 1.05 && size > (beats[i - 1] ?? 0) && size >= (beats[i + 1] ?? 0));
  expect(tops).toHaveLength(2);
  expect(beats.slice(22).every((size) => size === 1)).toBe(true);
  expect(pulse(0)).toBe(pulse(1));
});

it('cada corazoncito nace y se va invisible, sin saltos a la vista', () => {
  for (const { from } of FLOATS) for (let i = 1; i < STEPS.length; i++) {
    const before = floatPose(from, STEPS[i - 1]!), now = floatPose(from, STEPS[i]!);
    if (Math.abs(now.rise - before.rise) > 0.05) expect(Math.max(before.glow, now.glow)).toBeLessThan(0.05);
  }
});

it('los pajaritos brincan dos veces y caen donde estaban', () => {
  const hops = STEPS.map(hop);
  expect(hops.filter((up, i) => up > 1 && up > (hops[i - 1] ?? 0) && up >= (hops[i + 1] ?? 0))).toHaveLength(2);
  expect(Math.min(...hops)).toBe(0);
  expect([hop(0), hop(0.5), hop(1)].map((up) => Math.round(up * 1e6))).toEqual([0, 0, 0]);
});
