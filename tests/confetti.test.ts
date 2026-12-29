import { describe, expect, it } from 'vitest';
import { BITS, bitPose, signPose } from '../src/presentation/art/confetti';

const EACH = Array.from({ length: BITS }, (_, bit) => bit), STEPS = Array.from({ length: 169 }, (_, i) => i / 168);

describe('el confeti', () => {
  it('sale del letrero, sube, cae más abajo de donde salió y se desvanece', () => {
    for (const bit of EACH) {
      const path = STEPS.map((at) => bitPose(bit, at)), top = path.reduce((best, pose, i) => (pose.y < path[best]!.y ? i : best), 0);
      expect(path[0]).toMatchObject({ size: 0 });
      expect(Math.abs(path[0]!.x)).toBeLessThan(40);
      expect(path[0]!.y).toBeCloseTo(0, 9);
      expect(path[top]!.y).toBeLessThan(-60);
      expect(STEPS[top]!).toBeLessThan(0.4);
      expect(path.at(-1)!.y).toBeGreaterThan(90);
      expect(path.at(-1)!.glow).toBe(0);
    }
  });

  it('no se sale de un celular angosto ni pega brincos', () => {
    for (const bit of EACH) for (let i = 1; i < STEPS.length; i++) {
      const now = bitPose(bit, STEPS[i]!), before = bitPose(bit, STEPS[i - 1]!);
      expect(Math.abs(now.x)).toBeLessThan(195);
      expect(Math.abs(now.y - before.y)).toBeLessThan(14);
    }
  });

  it('el letrero entra primero y se va cuando ya cayó casi todo', () => {
    expect([signPose(0).glow, signPose(0.2).glow, signPose(0.8).glow, signPose(1).glow]).toEqual([0, 1, 1, 0]);
    expect(EACH.filter((bit) => bitPose(bit, 0.82).y > 40).length).toBeGreaterThan(BITS / 2);
  });
});
